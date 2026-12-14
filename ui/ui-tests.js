/* Phase 4.2 — ui/ui-tests.js (structural split from ui.js, lines 50–2331) */
function renderEditCreatedAtMeta() {
    const metaEl = document.getElementById('edit-created-at');
    if (!metaEl) return;
    if (!projectToEdit) {
        metaEl.textContent = '';
        return;
    }
    const project = myProjects.find((item) => item.id === projectToEdit);
    const runChip = buildRunIterationChip(project, 'edit-created-at-run-chip', { ignoreSync: true });
    metaEl.innerHTML = '<div class="edit-created-at-line">' + window.escapeHTML(formatEditProjectCreatedAt(project)) + '</div>' +
        (runChip ? '<div class="edit-created-at-run">' + runChip + '</div>' : '');
    metaEl.style.opacity = '1';
}

function getIssueRemovalDeadline(issueReportedAt) {
    if (!issueReportedAt) return null;
    var issueDate = new Date(issueReportedAt);
    if (Number.isNaN(issueDate.getTime())) return null;
    return new Date(issueDate.getTime() + (72 * 60 * 60 * 1000));
}

function getIssueRemovalCountdownText(issueReportedAt) {
    var deadline = getIssueRemovalDeadline(issueReportedAt);
    if (!deadline) return '';

    var remainingMs = deadline.getTime() - Date.now();
    if (remainingMs <= 0) {
        return window.t('issueCountdownExpired', {}, lang);
    }
    if (remainingMs < (60 * 60 * 1000)) {
        return window.t('issueCountdownLessThanHour', {}, lang);
    }

    var totalHours = Math.floor(remainingMs / (60 * 60 * 1000));
    var days = Math.floor(totalHours / 24);
    var hours = totalHours % 24;
    if (days > 0) {
        return window.t('issueCountdownDaysHours', {
            days: days,
            hours: hours,
        }, lang);
    }
    return window.t('issueCountdownHoursOnly', {
        hours: Math.max(1, totalHours),
    }, lang);
}

function getIssueAwaitingFixLabel(test) {
    var countdownText = getIssueRemovalCountdownText(test && test.issue_reported_at);
    if (!countdownText) {
        return window.t('issueAwaitingFix', {}, lang);
    }
    return window.t('issueAwaitingFixCountdown', {
        time_left: countdownText,
    }, lang);
}

function accessProblemMaterialIcon(name) {
    if (name === 'groups') {
        return '<svg class="apstep__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'
            + '<path fill="currentColor" d="M12 12.75c1.63 0 3.07.39 4.24.9 1.08.48 1.76 1.56 1.76 2.73V18H6v-1.61c0-1.18.68-2.26 1.76-2.73 1.17-.52 2.61-.91 4.24-.91zM4 13c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm1.13 1.1c-.37.14-.72.31-1.04.53C3.41 15.04 3 16.01 3 17.09V18h1.02v-1.61c0-.83.23-1.61.63-2.29zM20 13c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm-.89 1.63c-.32-.22-.67-.4-1.04-.53.4.68.63 1.46.63 2.29V18H21v-.91c0-1.08-.41-2.05-1.09-2.47zM12 6c1.66 0 3 1.34 3 3s-1.34 3-3 3-3-1.34-3-3 1.34-3 3-3z"/>'
            + '</svg>';
    }
    if (name === 'ac_unit') {
        return '<svg class="apstep__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'
            + '<path fill="currentColor" d="M22 11h-4.17l3.24-3.24-1.41-1.41L15 11h-2V9l4.66-4.66-1.42-1.41L13 6.17V2h-2v4.17L7.76 2.93 6.34 4.34 11 9v2H9L4.34 6.34 2.93 7.76 6.17 11H2v2h4.17l-3.24 3.24 1.41 1.41L9 13h2v2l-4.66 4.66 1.42 1.41L11 17.83V22h2v-4.17l3.24 3.24 1.42-1.41L13 15v-2h2l4.66 4.66 1.41-1.41L17.83 13H22z"/>'
            + '</svg>';
    }
    return '';
}

function getResolvedTestingDay(test) {
    if (test && test.is_external && typeof isExternalContinueModeEnabled === 'function' && isExternalContinueModeEnabled(test)) {
        return 14;
    }
    var serverTestingDays = Number(test && test.testing_days || 0);
    if (Number.isFinite(serverTestingDays) && serverTestingDays > 0) {
        return serverTestingDays;
    }
    return getUserTestingDay(test && test.start_date);
}

function isTestedToday(test) {
    if (!test || !test.last_check_date) return false;
    try {
        const lastCheckDate = parseLocalDateOnly(test.last_check_date);
        if (!lastCheckDate) return false;
        const today = parseLocalDateOnly(getLocalDate());
        if (!today) return false;
        // Compare dates without time component (both dates are at 00:00:00 due to parseLocalDateOnly)
        return lastCheckDate.getTime() === today.getTime();
    } catch (e) {
        return false;
    }
}

function formatDdMmYyyy(dateValue) {
    const value = dateValue instanceof Date ? dateValue : new Date(dateValue);
    if (Number.isNaN(value.getTime())) return '—';
    const day = String(value.getDate()).padStart(2, '0');
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const year = String(value.getFullYear());
    return day + '/' + month + '/' + year;
}

function showSyncLastDayNotice(event) {
    if (event) {
        event.preventDefault();
        event.stopPropagation();
    }
    const message = window.t('syncLastDayAlert', {}, lang);
    if (tg.showAlert) {
        tg.showAlert(message);
    } else if (window.showCustomAlert) {
        window.showCustomAlert(message);
    } else {
        alert(message);
    }
}

function getTesterOvertimeStats(tester) {
    var overtimeCheckins = Number(tester && tester.overtime_checkins);
    var overtimeSkips = Number(tester && tester.overtime_skips);
    var overtimeDays = Number(tester && tester.overtime_days);

    if (Number.isFinite(overtimeCheckins) && Number.isFinite(overtimeSkips) && Number.isFinite(overtimeDays)) {
        return {
            overtimeCheckins: Math.max(0, overtimeCheckins),
            overtimeSkips: Math.max(0, overtimeSkips),
            overtimeDays: Math.max(0, overtimeDays),
        };
    }

    var timeline = String(tester && tester.daily_timeline || '');
    if (timeline) {
        var overtimeTimeline = timeline.slice(14);
        return {
            overtimeCheckins: (overtimeTimeline.match(/2/g) || []).length,
            overtimeSkips: (overtimeTimeline.match(/3/g) || []).length,
            overtimeDays: overtimeTimeline.length,
        };
    }

    var totalCheckins = Math.max(0, Number(tester && tester.checkins_count || 0));
    var testingDay = getUserTestingDay(tester && tester.start_date, tester && tester.testing_days);
    var hasCheckedToday = (tester && tester.last_check_date || '') === getLocalDate();
    var realizedDays = Math.max(0, testingDay - (hasCheckedToday ? 0 : 1));
    var overtimeRealized = Math.max(0, realizedDays - 14);
    var fallbackCheckins = Math.max(0, totalCheckins - 14);
    return {
        overtimeCheckins: fallbackCheckins,
        overtimeSkips: Math.max(0, overtimeRealized - fallbackCheckins),
        overtimeDays: overtimeRealized,
    };
}

function syncPulseTickerSpeed(track) {
    if (!track) return;
    const firstContent = track.querySelector('.pulse-ticker-content');
    if (!firstContent) return;
    const width = Math.max(
        firstContent.offsetWidth || 0,
        firstContent.scrollWidth || 0
    );
    if (!width) return;
    // Constant linear speed (px/s). Duration must scale with content width,
    // otherwise longer ticker runs feel faster with a fixed 55s animation.
    const PX_PER_SEC = 42;
    const durationSec = Math.max(14, Math.round((width / PX_PER_SEC) * 10) / 10);
    track.style.animationDuration = durationSec + 's';
}

function mountPulseTicker(tickerContainer, tickerHtml, options) {
    const opts = options || {};
    const animate = opts.animate !== false;
    const signature = String(tickerHtml || '') + (animate ? '|loop' : '|static');
    const existingTrack = tickerContainer.querySelector('.pulse-ticker-track');

    // Keep the same DOM node when content is unchanged so CSS animation
    // does not restart and "jump" in perceived speed on cache refreshes.
    if (tickerContainer.dataset.tickerSig === signature && existingTrack) {
        if (animate) syncPulseTickerSpeed(existingTrack);
        return;
    }

    tickerContainer.dataset.tickerSig = signature;
    if (!animate) {
        tickerContainer.innerHTML = `
            <div class="pulse-ticker-track" style="animation: none;">
                <div class="pulse-ticker-content">${tickerHtml}</div>
            </div>
        `;
        return;
    }

    tickerContainer.innerHTML = `
        <div class="pulse-ticker-track">
            <div class="pulse-ticker-content">${tickerHtml} &nbsp;&bull;&nbsp;&nbsp;</div>
            <div class="pulse-ticker-content" aria-hidden="true">${tickerHtml} &nbsp;&bull;&nbsp;&nbsp;</div>
        </div>
    `;
    const track = tickerContainer.querySelector('.pulse-ticker-track');
    requestAnimationFrame(function() {
        requestAnimationFrame(function() {
            syncPulseTickerSpeed(track);
        });
    });
}

function renderEvents() {
    if (!arguments[0] && !isTabVisible('community')) return;
    const cardEl = document.getElementById('community-pulse');
    const collapsedView = document.getElementById('pulse-collapsed-view');
    const expandedView = document.getElementById('pulse-expanded-view');
    const tickerContainer = document.getElementById('pulse-ticker-container');
    const listEl = document.getElementById('events-list');
    const toggleEl = document.getElementById('events-toggle');

    if (!cardEl || !collapsedView || !expandedView || !tickerContainer || !listEl || !toggleEl) return;

    if (eventsExpanded) {
        cardEl.classList.remove('ticker-mode');
        collapsedView.style.display = 'none';
        expandedView.style.display = 'block';
    } else {
        cardEl.classList.add('ticker-mode');
        collapsedView.style.display = 'flex';
        expandedView.style.display = 'none';
    }

    // Render Collapsed Ticker View
    if (communityEvents === null) {
        mountPulseTicker(
            tickerContainer,
            `<span class="pulse-ticker-item">${t.pulseLoading || 'Loading...'}</span>`,
            { animate: false }
        );
    } else if (!communityEvents || !communityEvents.length) {
        const emptyText = t.pulseEmptyToday || (lang === 'ru' ? 'Сегодня событий нет. Пульс сообщества спокоен.' : 'No events today. Community pulse is calm.');
        mountPulseTicker(
            tickerContainer,
            `<span class="pulse-ticker-item">${emptyText}</span>`,
            { animate: false }
        );
    } else {
        // Filter events for today (local calendar date matching getLocalDate())
        const todayStr = getLocalDate();
        const todayEvents = communityEvents.filter((eventItem) => {
            if (!eventItem.created_at) return false;
            const eventDate = new Date(eventItem.created_at);
            if (Number.isNaN(eventDate.getTime())) return false;
            const eventLocalDateStr = eventDate.getFullYear() + '-' + String(eventDate.getMonth() + 1).padStart(2, '0') + '-' + String(eventDate.getDate()).padStart(2, '0');
            return eventLocalDateStr === todayStr;
        });

        let tickerHtml = '';
        if (todayEvents.length === 0) {
            const emptyTodayText = t.pulseEmptyToday || (lang === 'ru' ? 'Сегодня событий нет. Пульс сообщества спокоен.' : 'No events today. Community pulse is calm.');
            tickerHtml = `<span class="pulse-ticker-item">${emptyTodayText}</span>`;
            mountPulseTicker(tickerContainer, tickerHtml, { animate: false });
        } else {
            tickerHtml = todayEvents.map((eventItem) => {
                const rawText = (lang === 'ru' ? eventItem.text_ru : (eventItem.text_en || eventItem.text_ru)) || '';
                const text = sanitizePulseEventHtml(rawText);
                const date = new Date(eventItem.created_at);
                const timeStr = String(date.getHours()).padStart(2, '0') + ':' + String(date.getMinutes()).padStart(2, '0');
                return `<span class="pulse-ticker-item"><span class="pulse-ticker-time">${timeStr}</span> ${text}</span>`;
            }).join('<span class="pulse-ticker-separator">•</span>');
            mountPulseTicker(tickerContainer, tickerHtml, { animate: true });
        }
    }

    // Render Expanded View
    if (communityEvents === null) {
        listEl.innerHTML = `<div class="event-time">${t.pulseLoading}</div>`;
        toggleEl.style.display = 'none';
        return;
    }

    if (!communityEvents || !communityEvents.length) {
        listEl.innerHTML = `<div class="event-time">${t.pulseEmpty}</div>`;
        toggleEl.style.display = 'none';
        return;
    }

    const visibleEvents = eventsExpanded ? communityEvents : communityEvents.slice(0, 2);
    listEl.className = eventsExpanded ? 'events-list expanded' : 'events-list';

    listEl.innerHTML = visibleEvents.map((eventItem) => {
        const rawText = (lang === 'ru' ? eventItem.text_ru : (eventItem.text_en || eventItem.text_ru)) || '';
        const text = sanitizePulseEventHtml(rawText);
        return `
            <div class="event-item">
                <div class="event-time">${formatTimeAgo(eventItem.created_at)}</div>
                <div class="event-text">${text}</div>
            </div>
        `;
    }).join('');

    toggleEl.style.display = eventsExpanded ? '' : 'none';
}

function toggleEventsExpanded() {
    eventsExpanded = !eventsExpanded;
    renderEvents();
    if (tg.HapticFeedback) tg.HapticFeedback.selectionChanged();
}

function toggleTickerPause(event) {
    if (event && event.target && event.target.closest('a')) return;
    const track = document.querySelector('.pulse-ticker-track');
    if (track) {
        track.classList.toggle('paused');
        if (window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.HapticFeedback) {
            window.Telegram.WebApp.HapticFeedback.impactOccurred('light');
        }
    }
}

function getProjectLanguageToast(targetLang) {
    const langCode = String(targetLang || 'ALL').toUpperCase();
    if (langCode === 'RU') return window.t('projectLanguageToastRu', {}, lang);
    if (langCode === 'EN') return window.t('projectLanguageToastEn', {}, lang);
    return window.t('projectLanguageToastAll', {}, lang);
}

function isMutualExitFlow(test) {
    const joinType = String(test && test.join_type || '').toLowerCase();
    return joinType === 'mutual' || joinType === 'prelaunch';
}

function getCurrentUserKarmaValue() {
    const raw = visibilityStats && typeof visibilityStats.ownerKarma !== 'undefined'
        ? Number(visibilityStats.ownerKarma)
        : 0;
    return Number.isFinite(raw) ? raw : 0;
}

function getFinalizedGrantSkips(test) {
    // Prefer live API skips_count — same source as backend claim_grant / card copy.
    // Counting daily_timeline[0:14] over-counts incomplete timelines and showed grant ~0
    // while "пропусков 1/3 · грант ещё доступен" still looked correct.
    if (test && test.skips_count != null && test.skips_count !== '') {
        const fromApi = Number(test.skips_count);
        if (Number.isFinite(fromApi)) return Math.max(0, Math.floor(fromApi));
    }
    if (test && test.daily_timeline) {
        const timeline = String(test.daily_timeline || '');
        const baselinePeriod = timeline.substring(0, 14);
        const skipCount = (baselinePeriod.match(/[03]/g) || []).length;
        return Math.max(0, skipCount);
    }
    return 0;
}

function getGrantEstimateData(test) {
    const skips = getFinalizedGrantSkips(test);
    const karma = getCurrentUserKarmaValue();
    const base = 50;
    const karmaBonus = Math.min(Math.max(0, karma * 5), 100);
    const perfectBonus = skips === 0 ? 50 : 0;
    const eligible = skips <= 3;
    return {
        base,
        karma,
        karmaBonus,
        perfectBonus,
        skips,
        eligible,
        total: eligible ? Math.min(base + karmaBonus + perfectBonus, 200) : 0,
    };
}

function buildGrantSkipDots(skipsCount) {
    const skips = Math.max(0, Number(skipsCount || 0));
    return Array.from({ length: 3 }, function(_, index) {
        if (index === 0) {
            return skips > 0
                ? '<span class="skip-dot used"></span>'
                : '<span class="skip-dot available"></span>';
        }
        if (index === 1) {
            return skips > 1
                ? '<span class="skip-dot used"></span>'
                : '<span class="skip-dot available"></span>';
        }
        if (skips === 3) {
            return '<span class="skip-dot warning" title="3-й пропуск">⚠️</span>';
        }
        if (skips >= 4) {
            return '<span class="skip-dot used"></span>';
        }
        return '<span class="skip-dot available"></span>';
    }).join('');
}

function getActiveContractPossibleTotal(test) {
    const bounty = Math.max(0, Number(test && test.bounty_per_tester || 0));
    const grant = getGrantEstimateData(test);
    const grantTotal = Math.max(0, Number(grant && grant.total || 0));
    return {
        bounty: bounty,
        grant: grantTotal,
        grantData: grant,
        total: bounty + grantTotal,
    };
}

function getContractPossibleTotalReward(bountyPerTester) {
    const bounty = Math.max(0, Number(bountyPerTester || 0));
    const grant = getGrantEstimateData({ skips_count: 0, daily_timeline: '' });
    const grantTotal = Math.max(0, Number(grant && grant.total || 0));
    return {
        bounty: bounty,
        grant: grantTotal,
        total: bounty + grantTotal,
    };
}

function showGrantBreakdownAlertById(appId, event) {
    if (event) {
        event.preventDefault();
        event.stopPropagation();
    }
    const test = myTests.find(function(item) { return Number(item.id) === Number(appId); });
    if (!test) return;

    const grant = getGrantEstimateData(test);
    const message = grant.eligible
        ? window.t('grantBreakdownEligible', {
            base: formatUiAmount(grant.base, 1),
            karma: formatUiAmount(grant.karma, 1),
            karma_bonus: formatUiAmount(grant.karmaBonus, 1),
            perfect_bonus: formatUiAmount(grant.perfectBonus, 1),
            total: formatUiAmount(grant.total, 1),
            skips: grant.skips,
        }, lang)
        : window.t('grantBreakdownLost', {
            skips: grant.skips,
        }, lang);

    if (tg.showAlert) {
        tg.showAlert(message);
    } else if (window.showCustomAlert) {
        window.showCustomAlert(message);
    } else {
        showToast(message);
    }
}

function getProjectProtectionDays(test) {
    return Math.max(0, Number(test && (test.paid_protection_days || test.purchased_protection_days) || 0) || 0);
}

function getProjectCycleLimitDays(test) {
    return 14 + getProjectProtectionDays(test);
}

function getProjectLifecycleDay(test) {
    var platformDay = typeof getProjectPlatformDay === 'function'
        ? getProjectPlatformDay(test && test.created_at)
        : 1;
    platformDay = Number.isFinite(platformDay) && platformDay > 0 ? platformDay : 1;
    if (!isProjectSynced(test)) {
        return platformDay;
    }
    var googleDay = getProjectCurrentGoogleDay(test, platformDay);
    // Match backend enter_project_pending_completion: max(cycle_day, platform_day).
    return Math.max(platformDay, Number(googleDay) || 0, 1);
}

function isSameLocalCalendarDay(a, b) {
    if (!(a instanceof Date) || !(b instanceof Date)) return false;
    if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return false;
    return a.getFullYear() === b.getFullYear()
        && a.getMonth() === b.getMonth()
        && a.getDate() === b.getDate();
}

function getProjectCompletionDate(test, today) {
    var todayDate = today instanceof Date && !Number.isNaN(today.getTime())
        ? today
        : (parseLocalDateOnly(getLocalDate()) || new Date());
    var BUFFER_MS = 48 * 60 * 60 * 1000;
    var DAY_MS = 24 * 60 * 60 * 1000;
    var appStatus = String(test && (test.app_status || test.status) || '').toLowerCase();
    var isPendingCompletion = appStatus === 'pending_completion' || !!(test && test.is_pending_completion);
    var pendingStartedAt = test && test.pending_completion_started_at
        ? new Date(test.pending_completion_started_at).getTime()
        : NaN;

    // In Safety Buffer the archive deadline is fixed: started_at + 48h.
    if (isPendingCompletion && Number.isFinite(pendingStartedAt)) {
        return new Date(pendingStartedAt + BUFFER_MS);
    }

    var cycleLimit = getProjectCycleLimitDays(test);
    var lifecycleDay = getProjectLifecycleDay(test);
    // Backend enters pending when lifecycle_day > cycle_limit (next calendar day after the limit).
    var daysUntilBufferStart = Math.max(0, (cycleLimit + 1) - lifecycleDay);
    var todayStart = new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate());
    var bufferStart = new Date(todayStart.getTime() + (daysUntilBufferStart * DAY_MS));

    // Prefer the created_at-based wall clock when it is earlier/equal — same formula as owner PPC.
    var createdMs = test && test.created_at ? new Date(test.created_at).getTime() : NaN;
    if (Number.isFinite(createdMs)) {
        var createdBasedBufferStart = createdMs + (cycleLimit * DAY_MS);
        if (createdBasedBufferStart < bufferStart.getTime()) {
            bufferStart = new Date(createdBasedBufferStart);
        }
    }

    return new Date(bufferStart.getTime() + BUFFER_MS);
}

function getTestingTimelineMeta(test) {
    var today = parseLocalDateOnly(getLocalDate()) || new Date();
    var userTestingDayRaw = getResolvedTestingDay(test);
    var userTestingDay = typeof userTestingDayRaw === 'number' && userTestingDayRaw > 0 ? userTestingDayRaw : 1;
    var currentGoogleDay = 0;
    var projectDaysLeft = 0;
    var expectedTotalDays = Math.max(14, userTestingDay);
    var overtimeDays = 0;
    var isSynced = isProjectSynced(test);

    if (isSynced) {
        currentGoogleDay = getProjectCurrentGoogleDay(test, 0);
        projectDaysLeft = Math.max(0, 14 - currentGoogleDay);
        expectedTotalDays = userTestingDay + projectDaysLeft;
        overtimeDays = Math.max(0, expectedTotalDays - 14);
    }

    var finishDate = new Date(today.getTime() + (projectDaysLeft * 24 * 60 * 60 * 1000));
    var completionDate = getProjectCompletionDate(test, today);
    // "Last day!" = calendar day when the project actually ends (14 + paid protection + 48h buffer),
    // not merely Google 14/14.
    var isLastDay = isSameLocalCalendarDay(today, completionDate);
    return {
        today: today,
        userTestingDay: userTestingDay,
        currentGoogleDay: currentGoogleDay,
        projectDaysLeft: projectDaysLeft,
        expectedTotalDays: expectedTotalDays,
        overtimeDays: overtimeDays,
        isSynced: isSynced,
        finishDate: finishDate,
        completionDate: completionDate,
        isLastDay: isLastDay,
    };
}

function buildGrantProgressSegments(test, userTestingDay, expectedTotalDays, options) {
    options = options || {};
    var timeline = test.daily_timeline || '';
    var renderTimeline = timeline;
    var totalDays = Math.max(expectedTotalDays || 14, userTestingDay || 0, 1);
    var standardCheckins = 0, standardSkips = 0, overtimeCheckins = 0, overtimeSkips = 0;
    var currentDay = null;
    var currentDayState = '';
    var hasCheckedToday = isTestedToday(test);  // ← Use normalized date comparison
    var checkinsCount = Math.max(0, Number(test.checkins_count || 0));
    var skipsCount = Math.max(0, Number(test.skips_count || 0));
    // Fresh / rejoined cycle: counters are zero but an old daily_timeline may linger.
    // Never paint a previous run's markers onto a brand-new personal cycle.
    if (!test.last_check_date && checkinsCount === 0 && skipsCount === 0) {
        timeline = '';
        renderTimeline = '';
    } else {
        var realizedThrough = hasCheckedToday
            ? Math.max(0, userTestingDay || 0)
            : Math.max(0, (userTestingDay || 0) - 1);
        if (renderTimeline.length > realizedThrough) {
            renderTimeline = renderTimeline.slice(0, realizedThrough);
        }

        // The local calendar can advance before the server-side maintenance job
        // materializes yesterday's marker. The API counters are already
        // canonical at that point, so project the missing trailing markers for
        // display instead of painting an elapsed day as neutral gray.
        var knownSkips = (renderTimeline.match(/[03]/g) || []).length;
        var knownCheckins = (renderTimeline.match(/[12]/g) || []).length;
        while (renderTimeline.length < realizedThrough) {
            var projectedDay = renderTimeline.length + 1;
            var isProjectedToday = hasCheckedToday && projectedDay === userTestingDay;
            var shouldProjectSkip = !isProjectedToday && knownSkips < skipsCount;
            var marker;
            if (shouldProjectSkip) {
                marker = projectedDay > 14 ? '3' : '0';
                knownSkips++;
            } else {
                marker = projectedDay > 14 ? '2' : '1';
                knownCheckins++;
            }
            renderTimeline += marker;
        }
    }

    if (!hasCheckedToday && userTestingDay > 0 && renderTimeline.length >= userTestingDay) {
        var unresolvedMarker = renderTimeline[userTestingDay - 1] || '';
        if (unresolvedMarker === '0' || unresolvedMarker === '3') {
            renderTimeline = renderTimeline.slice(0, userTestingDay - 1) + renderTimeline.slice(userTestingDay);
        }
    }

    if (userTestingDay > 0 && userTestingDay <= totalDays) {
        currentDay = Math.max(1, Math.min(totalDays, userTestingDay || 1));
        currentDayState = hasCheckedToday ? 'completed' : 'pending';
    }

    function getDayState(dayNum) {
        const extraPaid = Number(test.paid_protection_days || test.purchased_protection_days || 0);
        const isBufferDay = dayNum > 14 + extraPaid;
        var ch = '';
        // Future personal days must stay empty even if a stale timeline string is longer.
        if (dayNum <= (hasCheckedToday ? userTestingDay : Math.max(0, userTestingDay - 1))) {
            ch = renderTimeline[dayNum - 1] || '';
        }
        
        // Fallback: if user is on Day 15+, ensure all days 1-14 are colored
        if (dayNum <= 14 && userTestingDay > 14) {
            if (ch !== '0') {
                ch = '1';
            }
        }
        
        var cls = 'remaining';
        if (isBufferDay) {
            cls = 'buffer-pause';
        } else {
            if (ch === '1') { cls = 'standard-checkin'; standardCheckins++; }
            else if (ch === '0') { cls = 'standard-skip'; standardSkips++; }
            else if (ch === '2') { cls = 'overtime-checkin'; overtimeCheckins++; }
            else if (ch === '3') { cls = 'overtime-skip'; overtimeSkips++; }
        }
        if (currentDay === dayNum) {
            if (currentDayState === 'completed') {
                cls += ' current-completed';
            } else if (currentDayState === 'pending') {
                cls += ' current-pending';
                cls += dayNum > 14 ? ' current-pending-overtime' : ' current-pending-base';
            }
        }
        return '<div class="grant-segment ' + cls + '" data-day="' + dayNum + '"></div>';
    }

    if (!timeline) {
        var totalCheckins = Math.max(0, Number(test.checkins_count || 0));
        var resolvedElapsed = Math.max(0, (userTestingDay || 0) - (hasCheckedToday ? 0 : 1));
        var standardElapsed = Math.min(14, resolvedElapsed);
        standardCheckins = Math.min(14, totalCheckins);
        standardSkips = Math.max(0, standardElapsed - standardCheckins);
        var overtimeElapsed = Math.max(0, resolvedElapsed - 14);
        overtimeCheckins = Math.max(0, totalCheckins - 14);
        overtimeSkips = Math.max(0, overtimeElapsed - overtimeCheckins);
        renderTimeline = ''
            + '1'.repeat(standardCheckins)
            + '0'.repeat(standardSkips)
            + '2'.repeat(overtimeCheckins)
            + '3'.repeat(overtimeSkips);
    }

    var baseSegments = [];
    for (var day = 1; day <= 14; day++) {
        baseSegments.push(getDayState(day));
    }

    const extraPaid = Number(test.paid_protection_days || test.purchased_protection_days || 0);
    const lastPaidDay = 14 + extraPaid;

    var overtimeSegments = [];
    for (var overtimeDay = 15; overtimeDay <= lastPaidDay; overtimeDay++) {
        var cls = 'future';
        if (currentDay === null || overtimeDay < currentDay) {
            cls = 'past';
        } else if (currentDay === overtimeDay) {
            cls = 'current';
        }
        overtimeSegments.push('<span class="grant-shield ' + cls + '" data-day="' + overtimeDay + '">🛡️</span>');
    }

    const isPendingCompletion = String(test.app_status || test.status || '').toLowerCase() === 'pending_completion';
    const isKickedSoft = !!(test.is_kicked_soft || String(test.progress_status || '').toLowerCase() === 'kicked_by_owner');
    const isInSafetyBuffer = !isKickedSoft && (
        isPendingCompletion || (userTestingDay >= 15 && userTestingDay > 14 + extraPaid)
    );

    const pendingStartedAt = test.pending_completion_started_at ? new Date(test.pending_completion_started_at).getTime() : null;
    const MAX_BUFFER_MS = 48 * 60 * 60 * 1000;
    let bufferBadgeHtml = '';
    if (!isKickedSoft && (isProjectSynced(test) || userTestingDay >= 15 || extraPaid > 0 || isPendingCompletion)) {
        // Active countdown only when the project is truly in pending_completion
        // with a real started_at. Never invent "113h left" from created_at+14d.
        if (isPendingCompletion && pendingStartedAt && Number.isFinite(pendingStartedAt)) {
            const remainingMs = Math.min(MAX_BUFFER_MS, Math.max(0, pendingStartedAt + MAX_BUFFER_MS - Date.now()));
            const remainingTotalMinutes = Math.floor(remainingMs / (60 * 1000));
            const remainingHours = Math.floor(remainingTotalMinutes / 60);
            const remainingMinutes = remainingTotalMinutes % 60;
            const timeText = lang === 'ru'
                ? `⏳ Осталось ${remainingHours}ч ${remainingMinutes}м`
                : `⏳ Remaining ${remainingHours}h ${remainingMinutes}m`;
            bufferBadgeHtml = '<span class="timeline-buffer-badge active">' + timeText + '</span>';
        } else {
            const timeText = lang === 'ru' ? '+⏳ 48ч' : '+⏳ 48h';
            bufferBadgeHtml = '<span class="timeline-buffer-badge inactive">' + timeText + '</span>';
        }
    }

    var remainingDays = Math.max(0, totalDays - renderTimeline.length);
    const showOvertimeRow = !options.hideOvertimeRow
        && !isKickedSoft
        && (extraPaid > 0 || isInSafetyBuffer || userTestingDay >= 15 || isProjectSynced(test));
    const rangeText = lastPaidDay > 14 ? '15-' + lastPaidDay : '15+';

    const noteText = extraPaid > 0
        ? (lang === 'ru' 
            ? 'Награда за чекин: +0.1 ☯️ Кармы и доля из фонда💎$BUST' 
            : 'Reward for check-in: +0.1 ☯️ Karma and a share of the 💎$BUST pool')
        : window.t('timelineOvertimeRewardNote', {}, lang);

    var html = '<div class="timeline-compact">' +
        '<div class="timeline-row">' +
            '<div class="timeline-row-head">' +
                '<span class="timeline-row-title">' + window.escapeHTML(window.t('timelinePrimaryTitle', {}, lang)) + '</span>' +
                '<span class="timeline-row-range">1-14</span>' +
            '</div>' +
            '<div class="grant-progress-container timeline-row-track is-primary">' + baseSegments.join('') + '</div>' +
        '</div>' +
        (showOvertimeRow
            ? '<div class="timeline-row timeline-row-overtime">' +
                '<div class="timeline-row-head">' +
                    '<span class="timeline-row-title">' + window.escapeHTML(window.t('timelineOvertimeTitle', {}, lang)) + '</span>' +
                    '<span class="timeline-row-range">' + rangeText + '</span>' +
                '</div>' +
                '<div class="grant-progress-container timeline-row-track is-overtime" style="display: flex; align-items: center; gap: 8px;">' + 
                    overtimeSegments.join('') + 
                    bufferBadgeHtml + 
                '</div>' +
                '<div class="timeline-row-note">' + window.escapeHTML(noteText) + '</div>' +
            '</div>'
            : '') +
    '</div>';

    return {
        html: html,
        baseSegmentsHtml: baseSegments.join(''),
        standardCheckins: standardCheckins,
        standardSkips: standardSkips,
        overtimeCheckins: overtimeCheckins,
        overtimeSkips: overtimeSkips,
        remainingDays: remainingDays,
        totalDays: totalDays,
        currentDay: currentDay,
        currentDayState: currentDayState,
    };
}

function getUserTestingDay(startDate, explicitTestingDays) {
    var resolvedTestingDays = Number(explicitTestingDays || 0);
    if (Number.isFinite(resolvedTestingDays) && resolvedTestingDays > 0) {
        return resolvedTestingDays;
    }
    if (!startDate) return null;
    var startedAt = (typeof parseLocalDateOnly === 'function')
        ? parseLocalDateOnly(startDate)
        : new Date(startDate);
    if (!startedAt || Number.isNaN(startedAt.getTime())) return null;
    var todayRaw = (typeof getLocalDate === 'function') ? getLocalDate() : null;
    var today = (typeof parseLocalDateOnly === 'function' && todayRaw)
        ? parseLocalDateOnly(todayRaw)
        : (todayRaw ? new Date(todayRaw) : null);
    if (!today || Number.isNaN(today.getTime())) return null;
    return Math.floor((today - startedAt) / (1000 * 60 * 60 * 24)) + 1;
}

function isMandatoryScreenshotDay(testingDay, test) {
    if(test && test.live_bridge)return (test.live_bridge.control_days||[]).includes(Number(testingDay));
    return [1, 4, 7, 10, 14].includes(testingDay);
}

function isScreenshotOnlyControlDay(testingDay) {
    return Number(testingDay || 0) === 1;
}

function getOwnerActiveStatus(lastOwnerActivity) {
    return getOwnerActivityMeta(lastOwnerActivity).tone === 'online';
}

function getOwnerActivityMeta(lastOwnerActivity) {
    if (!lastOwnerActivity) {
        return {
            tone: 'offline',
            chipClass: 'accent-red',
            detailClass: 'offline',
            label: window.t('ownerInactiveText', {}, lang),
        };
    }
    const dt = new Date(lastOwnerActivity);
    if (Number.isNaN(dt.getTime())) {
        return {
            tone: 'offline',
            chipClass: 'accent-red',
            detailClass: 'offline',
            label: window.t('ownerInactiveText', {}, lang),
        };
    }
    const diffMs = Date.now() - dt.getTime();
    if (diffMs < (24 * 60 * 60 * 1000)) {
        return {
            tone: 'online',
            chipClass: 'accent-green',
            detailClass: 'online',
            label: window.t('ownerActiveRecentText', {}, lang),
        };
    }
    if (diffMs < (72 * 60 * 60 * 1000)) {
        return {
            tone: 'warm',
            chipClass: 'accent-yellow',
            detailClass: 'warm',
            label: window.t('ownerSeen13DaysText', {}, lang),
        };
    }
    return {
        tone: 'offline',
        chipClass: 'accent-red',
        detailClass: 'offline',
        label: window.t('ownerInactiveText', {}, lang),
    };
}

function getOwnerDetailStatusText(lastOwnerActivity) {
    if (!lastOwnerActivity) {
        return window.t('ownerStatusUnknownText', {}, lang);
    }
    const dt = new Date(lastOwnerActivity);
    if (Number.isNaN(dt.getTime())) {
        return window.t('ownerStatusUnknownText', {}, lang);
    }
    const dayMs = 24 * 60 * 60 * 1000;
    const diffMs = Math.max(0, Date.now() - dt.getTime());
    if (diffMs < dayMs) {
        return window.t('ownerStatusRecentText', {}, lang);
    }
    const diffDays = Math.max(1, Math.floor(diffMs / dayMs));
    if (diffDays <= 3) {
        return window.t('ownerStatusFewDaysText', {}, lang);
    }
    return window.t('ownerStatusLastSeenDaysText', { count: diffDays }, lang);
}

function getRewardsChipLabel(rewardsSummary) {
    const rewardsKarma = Number(rewardsSummary && rewardsSummary.total_karma || 0);
    const rewardsBust = Number(rewardsSummary && rewardsSummary.total_bust || 0);
    if (rewardsKarma <= 0 && rewardsBust <= 0) {
        return '';
    }
    if (rewardsKarma > 0 && rewardsBust > 0) {
        return window.t('appRewardsChipLabel', {
            karma: formatAmountValue(rewardsKarma, 1),
            bust: formatAmountValue(rewardsBust, 1),
        }, lang);
    }
    if (rewardsKarma > 0) {
        return window.t('appRewardsChipKarmaOnly', {
            karma: formatAmountValue(rewardsKarma, 1),
        }, lang);
    }
    return window.t('appRewardsChipBustOnly', {
        bust: formatAmountValue(rewardsBust, 1),
    }, lang);
}

function getOwnerLastSeenToastText(lastOwnerActivity) {
    if (!lastOwnerActivity) {
        return window.t('ownerLastSeenUnknown', {}, lang);
    }
    const dt = new Date(lastOwnerActivity);
    if (Number.isNaN(dt.getTime())) {
        return window.t('ownerLastSeenUnknown', {}, lang);
    }
    const diffMs = Math.max(0, Date.now() - dt.getTime());
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffHours < 1) {
        return window.t('ownerLastSeenJustNow', {}, lang);
    }
    if (diffHours < 24) {
        return window.t('ownerLastSeenHoursAgo', { count: diffHours }, lang);
    }
    return window.t('ownerLastSeenDaysAgo', { count: Math.max(1, diffDays) }, lang);
}

function showOwnerLastSeenToast(lastOwnerActivity) {
    try {
        if (window.tg && window.tg.HapticFeedback && typeof window.tg.HapticFeedback.impactOccurred === 'function') {
            window.tg.HapticFeedback.impactOccurred('light');
        }
    } catch (e) {}
    showToast(getOwnerLastSeenToastText(lastOwnerActivity));
}

function hasManualProjectSync(test) {
    var lastSyncDate = parseLocalDateOnly(test && test.last_sync_date);
    if (!(lastSyncDate && !Number.isNaN(lastSyncDate.getTime()))) {
        return false;
    }
    var createdAt = parseLocalDateOnly(test && test.created_at);
    if (createdAt && lastSyncDate < createdAt) {
        return false;
    }
    return true;
}

function hasMeaningfulProjectSync(test) {
    if (getProjectSyncStartDay(test) < 1 || !hasManualProjectSync(test)) {
        return false;
    }
    if (test && test.sync_message && String(test.sync_message).trim()) {
        return true;
    }
    if (getProjectSyncStartDay(test) > 1) {
        return true;
    }
    var createdAt = parseLocalDateOnly(test && test.created_at);
    var lastSyncDate = parseLocalDateOnly(test && test.last_sync_date);
    if (createdAt && lastSyncDate && createdAt.getTime() !== lastSyncDate.getTime()) {
        return true;
    }
    return !!(test && test.sync_notification_sent);
}

function isProjectSynced(test) {
    return hasMeaningfulProjectSync(test);
}
window.isProjectSynced = isProjectSynced;
window.hasMeaningfulProjectSync = hasMeaningfulProjectSync;

function buildTestOwnerSubtitle(test) {
    if (!test || typeof test !== 'object') return '';
    var username = String(test.owner_username || '').trim().replace(/^@+/, '');
    var fullName = String(test.owner_full_name || '').trim();
    if (fullName && username) {
        return window.t('testCardOwnerSubtitle', { name: fullName, username: username }, lang);
    }
    if (username) {
        return window.t('testCardOwnerUsernameOnly', { username: username }, lang);
    }
    return fullName;
}

function isProjectUpdateTipDismissed(appId) {
    const key = 'update_tip_dismissed_' + String(Number(appId) || 0);
    if (key.endsWith('_0')) {
        return true;
    }
    try {
        return localStorage.getItem(key) === 'true';
    } catch (error) {
        return false;
    }
}

function dismissProjectUpdateTip(appId, event) {
    if (event) {
        event.preventDefault();
        event.stopPropagation();
    }
    const normalizedId = Number(appId) || 0;
    if (!normalizedId) {
        return false;
    }
    try {
        localStorage.setItem('update_tip_dismissed_' + String(normalizedId), 'true');
    } catch (error) {}
    const banner = document.getElementById('update-tip-' + normalizedId);
    if (banner) {
        banner.remove();
    }
    try {
        if (window.tg && window.tg.HapticFeedback && typeof window.tg.HapticFeedback.impactOccurred === 'function') {
            window.tg.HapticFeedback.impactOccurred('light');
        }
    } catch (error) {}
    return false;
}

function toggleCheckpointAccordion(element, event) {
    if (event) {
        event.stopPropagation();
        if (typeof event.preventDefault === 'function') {
            event.preventDefault();
        }
    }
    const root = element ? element.closest('.checkpoint-accordion') : null;
    if (!root) return;
    const wasOpen = root.classList.contains('is-open');
    root.classList.toggle('is-open', !wasOpen);
    try {
        if (window.tg && window.tg.HapticFeedback && typeof window.tg.HapticFeedback.selectionChanged === 'function') {
            window.tg.HapticFeedback.selectionChanged();
        }
    } catch (e) {}
}

function resolveProofsTopicUrl() {
    var configured = String((window.App && window.App.proofsTopicUrl) || '').trim().replace(/\/+$/, '');
    if (configured && configured.indexOf('/joinchat/') === -1 && configured.indexOf('t.me/+') === -1) {
        return configured;
    }
    return String(
        (window.App && window.App.publicGroupUrl)
        || window.FEEDBACK_PUBLIC_LINK_BASE
        || 'https://t.me/googleplay_console_12testers'
    ).trim().replace(/\/+$/, '');
}

function openTelegramDeepLink(url) {
    var target = String(url || '').trim();
    if (!target) return false;
    try {
        if (window.Telegram && window.Telegram.WebApp && typeof window.Telegram.WebApp.openTelegramLink === 'function') {
            window.Telegram.WebApp.openTelegramLink(target);
            return true;
        }
        if (window.tg && typeof window.tg.openTelegramLink === 'function') {
            window.tg.openTelegramLink(target);
            return true;
        }
    } catch (error) {}
    window.open(target, '_blank', 'noopener');
    return true;
}

async function openTodayCheckinReport(proofId, event) {
    if (event) {
        event.stopPropagation();
        if (typeof event.preventDefault === 'function') event.preventDefault();
    }
    var id = Number(proofId || 0);
    if (id > 0) {
        try {
            var initData = typeof getTelegramInitDataRaw === 'function' ? getTelegramInitDataRaw() : '';
            var request = (typeof fetchWithRetry === 'function')
                ? fetchWithRetry(API_BASE + '/checkin-proofs/' + id + '/details?init_data=' + encodeURIComponent(initData), { timeoutMs: 20000 }, 1)
                : fetch(API_BASE + '/checkin-proofs/' + id + '/details?init_data=' + encodeURIComponent(initData));
            var response = await request;
            var payload = await response.json().catch(function () { return {}; });
            var urls = payload && payload.proof && payload.proof.original_message_urls;
            var target = Array.isArray(urls) ? String(urls[0] || '') : '';
            if (/^https:\/\/t\.me\//i.test(target) && openTelegramDeepLink(target)) {
                return;
            }
        } catch (error) {}
    }
    openTelegramDeepLink(resolveProofsTopicUrl());
}

async function openCheckpointReminderAction(appId, ownerUsername, event) {
    if (event) event.stopPropagation();
    var test = typeof _checkinProofTest === 'function' ? _checkinProofTest(appId) : null;
    var external = !!(test && (test.is_external || test.is_guest || String(test.flow || '') === 'external'));
    if (!external && typeof isRuntimeConfigReady === 'function' && !isRuntimeConfigReady()) {
        if (!await ensureRuntimeConfigReady()) return;
    }
    if (!external && typeof isInternalScreenshotProofUploadEnabled === 'function' && isInternalScreenshotProofUploadEnabled(test)) {
        return openTodayCheckinReport(Number(test && test.today_proof_id || 0), event);
    }
    // This is a reminder for an already completed check-in, not a new check-in.
    openTelegramProfile(ownerUsername, event);
}

function getScreenshotReminderHtml(test) {
    const testingDay = getResolvedTestingDay(test);
    if (!isMandatoryScreenshotDay(testingDay,test)) {
        return '';
    }

    const currentLang = (typeof lang !== 'undefined' && lang) ? lang : 'ru';
    const accTitle = (typeof window.t === 'function' ? window.t('checkpointAccordionTitle', {}, currentLang) : null) || 'Контрольный день';
    const isExternal = !!(test && (test.is_external || test.is_guest || String(test.flow || '') === 'external'));
    const configPending = !isExternal && typeof isRuntimeConfigReady === 'function' && !isRuntimeConfigReady();
    const usesProofUpload = typeof window.isInternalScreenshotProofUploadEnabled === 'function'
        ? window.isInternalScreenshotProofUploadEnabled(test)
        : false;
    const dayText = (typeof window.t === 'function' ? window.t('checkpointTestingDayText', { day: testingDay }, currentLang) : null) || `Вы тестируете это приложение ${testingDay}-й день из 14.`;
    const schedKey = usesProofUpload ? 'checkpointScheduleTextProof' : 'checkpointScheduleText';
    const schedText = (typeof window.t === 'function' ? window.t(schedKey, {}, currentLang) : null)
        || 'Контрольные дни: 1, 4, 7, 10 и 14.\nВ эти дни необходимо отправить разработчику скриншот запущенного приложения в личные сообщения (также можно приложить найденный баг или рекомендацию).';
    const doneTitle = (typeof window.t === 'function' ? window.t('checkpointCheckinDoneTitle', {}, currentLang) : null) || 'Чекин засчитан';
    const doneHintKey = usesProofUpload ? 'checkpointCheckinDoneHintProof' : 'checkpointCheckinDoneHint';
    const doneHint = (typeof window.t === 'function' ? window.t(doneHintKey, {}, currentLang) : null)
        || 'Если по какой-то причине скриншот ещё не отправляли, его необходимо отправить сейчас!';
    const btnLabel = (typeof window.t === 'function' ? window.t('screenshotReminderBtn', {}, currentLang) : null) || '💬 Отправить скриншот';
    const reportBtnLabel = (typeof window.t === 'function' ? window.t('checkpointOpenReportBtn', {}, currentLang) : null) || 'Открыть отчёт';
    const todayProofId = Number(test && test.today_proof_id || 0);

    const safeOwner = test && test.owner_username ? escapeInlineJsString(test.owner_username) : '';
    const actionButton = usesProofUpload
        ? `<button type="button" class="btn checkpoint-accordion__topic-btn" onclick="openTodayCheckinReport(${todayProofId}, event)"><span class="checkpoint-accordion__btn-icon" aria-hidden="true">↗</span> ${window.escapeHTML(reportBtnLabel)}</button>`
        : (safeOwner
            ? `<button type="button" class="btn btn-primary checkpoint-accordion__dm-btn" onclick="openCheckpointReminderAction(${Number(test.id)}, '${safeOwner}', event)"><span class="checkpoint-accordion__btn-icon">💬</span> ${window.escapeHTML(btnLabel.replace(/^💬\s*/, ''))}</button>`
            : '');

    const bodyHtml = configPending
        ? `<div class="checkpoint-accordion__status-desc">${window.escapeHTML(window.t(window.App.runtimeConfigStatus === 'error' ? 'runtimeConfigUnavailable' : 'runtimeConfigChecking', {}, currentLang))}</div>
           <button type="button" class="btn checkpoint-accordion__topic-btn" onclick="ensureRuntimeConfigReady()">${window.escapeHTML(window.t('runtimeConfigRetry', {}, currentLang))}</button>`
        : usesProofUpload
        ? `<div class="checkpoint-accordion__status-box">
                        <div class="checkpoint-accordion__status-title">✅ <strong>${window.escapeHTML(doneTitle)}</strong></div>
                        <div class="checkpoint-accordion__status-desc">${window.escapeHTML(doneHint)}</div>
                    </div>
                    ${actionButton}`
        : `<div class="checkpoint-accordion__progress">
                        ${window.escapeHTML(dayText)}
                    </div>
                    <div class="checkpoint-accordion__rules">
                        ${window.escapeHTML(schedText).replace(/\n/g, '<br>')}
                    </div>
                    <div class="checkpoint-accordion__status-box">
                        <div class="checkpoint-accordion__status-title">✅ <strong>${window.escapeHTML(doneTitle)}</strong></div>
                        <div class="checkpoint-accordion__status-desc">${window.escapeHTML(doneHint)}</div>
                    </div>
                    ${actionButton}`;

    return `
        <div class="checkpoint-accordion" onclick="event.stopPropagation()">
            <div class="checkpoint-accordion__header" onclick="toggleCheckpointAccordion(this, event)" role="button" tabindex="0">
                <div class="checkpoint-accordion__header-left">
                    <span class="checkpoint-accordion__icon">📸</span>
                    <span class="checkpoint-accordion__title">${window.escapeHTML(accTitle)}</span>
                    <span class="checkpoint-accordion__badge">
                        <svg class="checkpoint-accordion__info-icon" viewBox="0 0 24 24" width="13" height="13" fill="currentColor">
                            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/>
                        </svg>
                    </span>
                </div>
                <div class="checkpoint-accordion__header-right">
                    <svg class="checkpoint-accordion__arrow" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <polyline points="6 9 12 15 18 9"></polyline>
                    </svg>
                </div>
            </div>
            <div class="checkpoint-accordion__content">
                <div class="checkpoint-accordion__body">
                    ${bodyHtml}
                </div>
            </div>
        </div>
    `;
}

/** Tags a chip as the card's "testing type" anchor so styling can lift it above the rest. */
function markSourceChip(chipHtml) {
    if (!chipHtml) return '';
    return chipHtml.replace('class="meta-chip', 'class="meta-chip meta-chip--source');
}

function getTestSourceChip(test) {
    const chips = [];

    if (test && (test.accepts_email_testers || String(test.test_mode || '').toLowerCase() === 'email_list')) {
        const label = window.t('emailTestBadge', {}, lang);
        chips.push(`<span class="meta-chip accent-orange" onclick="event.stopPropagation(); showToast('${escapeInlineJsString(window.t('emailTestModeChipToast', {}, lang))}')">✉️ ${window.escapeHTML(label)}</span>`);
    }

    const joinType = String(test && test.join_type || '').toLowerCase();
    if (joinType === 'bounty') {
        const possible = typeof getActiveContractPossibleTotal === 'function'
            ? getActiveContractPossibleTotal(test)
            : { total: Number(test && test.bounty_per_tester || 0) };
        const amountLabel = typeof formatAmountValue === 'function'
            ? formatAmountValue(possible.total, 1)
            : String(Number(possible.total || 0));
        const chipTitle = window.escapeHTML(window.t('bountyPossibleTotalChipHint', {}, lang));
        chips.push(markSourceChip(`<span class="meta-chip accent-purple notranslate" style="cursor: pointer;" title="${chipTitle}" onclick="openBountyInfoModal(${test.id}, event)">💎 ${window.escapeHTML(window.t('testSourceBounty', {}, lang))} ~${amountLabel}</span>`));
    } else if (joinType === 'mutual') {
        if (typeof buildBarterChipHtml === 'function') {
            chips.push(markSourceChip(buildBarterChipHtml(test)));
        } else {
            chips.push(markSourceChip(`<span class="meta-chip accent-green">🤝 ${window.escapeHTML(window.t('testSourceMutual', {}, lang))}</span>`));
        }
    } else if (joinType === 'prelaunch') {
        if (typeof buildBarterChipHtml === 'function') {
            chips.push(markSourceChip(buildBarterChipHtml(test)));
        } else {
            chips.push(markSourceChip(`<span class="meta-chip accent-blue">🚀 ${window.escapeHTML(window.t('testSourcePrelaunch', {}, lang))}</span>`));
        }
    } else if (joinType === 'direct' || joinType === 'invite') {
        chips.push(markSourceChip(`<span class="meta-chip">🔗 ${window.escapeHTML(window.t('testSourceInvite', {}, lang))}</span>`));
    }

    return chips.join('');
}

function getTesterSourceMeta(joinType) {
    const normalized = String(joinType || 'invite').toLowerCase();
    if (normalized === 'bounty') {
        return { icon: '💎', label: window.t('testerSourceBountyFull', {}, lang) };
    }
    if (normalized === 'mutual') {
        return { icon: '🤝', label: window.t('testerSourceMutualFull', {}, lang) };
    }
    if (normalized === 'prelaunch') {
        return { icon: '🚀', label: window.t('testerSourcePrelaunchFull', {}, lang) };
    }
    if (normalized === 'direct' || normalized === 'invite') {
        return { icon: '🔗', label: window.t('testerSourceInviteNoMutualFull', {}, lang) };
    }
    return { icon: '🔗', label: window.t('testerSourceInviteNoMutualFull', {}, lang) };
}

function buildRunIterationChip(item, className, opts) {
    const normalizedIteration = Number((item && item.run_iteration) || 1);
    if (!Number.isFinite(normalizedIteration) || normalizedIteration <= 1) {
        return '';
    }
    const ignoreSync = !!(opts && opts.ignoreSync);
    if (!ignoreSync && (!item || typeof isProjectSynced !== 'function' || !isProjectSynced(item))) {
        return '';
    }
    return `<span class="${className || 'meta-chip accent-blue'}">${window.escapeHTML(window.t('projectRunIterationChip', { count: normalizedIteration }, lang))}</span>`;
}

function _isMutualOfferProjectCandidate(project) {
    if (!project || !project.id) return false;
    var mode = String(project.mode || '').toLowerCase();
    if (mode !== 'mutual' && mode !== 'hybrid') return false;
    var projectStatus = String(project.status || 'active').toLowerCase();
    return projectStatus !== 'archived';
}

function getMutualOfferProjectChoicesForOwner(targetOwnerId) {
    var normalizedTargetOwnerId = Number(targetOwnerId || 0);
    var normalizedUserId = Number(userId || 0);
    var projects = Array.isArray(myProjects) ? myProjects : [];

    if (!normalizedTargetOwnerId || !normalizedUserId || normalizedTargetOwnerId === normalizedUserId) {
        return [];
    }

    return projects.filter(_isMutualOfferProjectCandidate);
}

function getAvailableMutualProjectsForOwner(targetOwnerId) {
    var normalizedTargetOwnerId = Number(targetOwnerId || 0);
    if (!normalizedTargetOwnerId) return [];

    return getMutualOfferProjectChoicesForOwner(targetOwnerId).filter(function(project) {
        var testers = Array.isArray(project.testers) ? project.testers : [];
        var activeMutualTesters = testers.filter(function(tester) {
            return String(tester && tester.join_type || 'invite').toLowerCase() !== 'bounty';
        }).length;
        var limitMutual = Math.max(1, Number(project.limit_mutual || 0));
        if (activeMutualTesters >= limitMutual) {
            return false;
        }

        return !testers.some(function(tester) {
            return Number(tester && tester.tester_id || 0) === normalizedTargetOwnerId;
        });
    });
}

function getExistingMutualTargetLink(targetAppId, targetOwnerId) {
    var appId = Number(targetAppId || 0);
    var ownerId = Number(targetOwnerId || 0);
    if (!appId) return null;
    var tasks = Array.isArray(myTests) ? myTests : [];
    var linkedTask = tasks.find(function(test) {
        if (!test || Number(test.id) !== appId || test.is_external || test.is_guest || test.is_left_soft) return false;
        if (String(test.progress_status || 'active').toLowerCase() !== 'active') return false;
        if (['active', 'pending_completion'].indexOf(String(test.app_status || 'active').toLowerCase()) === -1) return false;
        var joinType = String(test.join_type || '').toLowerCase();
        return joinType === 'mutual' || joinType === 'prelaunch' || Number(test.reciprocal_app_id || 0) > 0;
    });
    if (linkedTask) return { projectId: Number(linkedTask.reciprocal_app_id || 0) };
    // My Tests may not have loaded yet. The owner's roster is an independent
    // source, but only an explicit reciprocal app id proves this exact link.
    var projects = Array.isArray(myProjects) ? myProjects : [];
    return projects.find(function(project) {
        if (!project || ['active', 'pending_completion'].indexOf(String(project.app_status || project.status || 'active').toLowerCase()) === -1) return false;
        return (Array.isArray(project.testers) ? project.testers : []).some(function(tester) {
            return tester && Number(tester.tester_id) === ownerId && !tester.is_left_soft
                && String(tester.progress_status || 'active').toLowerCase() === 'active'
                && Number(tester.reciprocal_app_id || 0) === appId;
        });
    }) || null;
}

function canProposeMutualFromTest(test) {
    var targetOwnerId = Number(test && test.owner_id || 0);
    var joinType = String(test && test.join_type || '').toLowerCase();
    var appStatus = String(test && test.app_status || 'active').toLowerCase();
    if (getExistingMutualTargetLink(test && test.id, targetOwnerId)) return false;

    if (!targetOwnerId || targetOwnerId === Number(userId || 0)) {
        return false;
    }
    // Guest/external tracking has no reciprocal owner on the platform.
    if (test && (test.is_external || test.is_guest || String(test.flow || '').toLowerCase() === 'external')) {
        return false;
    }
    if (typeof isGuestOriginTest === 'function' && isGuestOriginTest(test)) {
        return false;
    }
    // Contract/bounty tests are paid slots — no mutual-offer chip on those cards.
    if (joinType === 'mutual' || joinType === 'bounty' || appStatus === 'archived') {
        return false;
    }
    if (Number(test && test.reciprocal_app_id || 0) > 0) {
        return false;
    }

    return getAvailableMutualProjectsForOwner(targetOwnerId).length > 0;
}

function buildProposeMutualChip(test) {
    if (!canProposeMutualFromTest(test)) {
        return '';
    }

    return `<button class="meta-chip accent-blue" onclick="createMutualOffer(${Number(test.id || 0)}, ${Number(test.owner_id || 0)}, event)">${window.escapeHTML(window.t('proposeMutualBtn', {}, lang))}</button>`;
}

function formatOwnerSlaHoursLabel(hoursRaw) {
    const hoursNum = Number(hoursRaw);
    if (!Number.isFinite(hoursNum) || hoursNum <= 0) return '';
    if (typeof formatFeedbackAvgResponseHours === 'function') {
        return formatFeedbackAvgResponseHours(hoursNum * 3600 * 1000);
    }
    const totalMins = Math.max(1, Math.round(hoursNum * 60));
    if (totalMins < 60) {
        return lang === 'ru' ? (totalMins + ' мин') : (totalMins + 'm');
    }
    const hours = Math.floor(totalMins / 60);
    const mins = totalMins % 60;
    if (mins === 0) {
        return lang === 'ru' ? (hours + ' ч') : (hours + 'h');
    }
    return lang === 'ru'
        ? (hours + ' ч ' + mins + ' мин')
        : (hours + 'h ' + mins + 'm');
}

function formatOwnerSlaDisplay(hoursRaw) {
    const hoursNum = Number(hoursRaw);
    const hasValue = hoursRaw != null && hoursRaw !== '' && Number.isFinite(hoursNum) && hoursNum > 0;
    const label = hasValue
        ? (formatOwnerSlaHoursLabel(hoursNum) || (window.t('feedbackSlaChipDash', {}, lang) || '—'))
        : (window.t('feedbackSlaChipDash', {}, lang) || '—');
    let tone = '';
    if (hasValue) {
        if (hoursNum > 72) tone = 'slow';
        else if (hoursNum < 24) tone = 'fast';
    }
    return { label: label, tone: tone, hasValue: hasValue, hours: hasValue ? hoursNum : null };
}
window.formatOwnerSlaDisplay = formatOwnerSlaDisplay;

function formatProtectionBadgeLabel(extraPaid, poolAmount, lang) {
    if (extraPaid <= 0) {
        return window.t('ppcProtectedBadge', {}, lang) || (lang === 'en' ? '🛡 Protected' : '🛡 Защищён');
    }
    const formattedBust = typeof formatAmountValue === 'function' ? formatAmountValue(poolAmount, 1) : poolAmount;
    if (poolAmount > 0) {
        if (lang === 'en') {
            const dayStr = extraPaid === 1 ? '1 day' : (extraPaid + ' days');
            return '+' + dayStr + ' • ' + formattedBust + ' $BUST';
        }
        let dayWord = 'дней';
        const lastDigit = extraPaid % 10;
        const lastTwo = extraPaid % 100;
        if (lastTwo < 11 || lastTwo > 14) {
            if (lastDigit === 1) dayWord = 'день';
            else if (lastDigit >= 2 && lastDigit <= 4) dayWord = 'дня';
        }
        return '+' + extraPaid + ' ' + dayWord + ' • ' + formattedBust + ' $BUST';
    }
    if (lang === 'en') {
        return '+' + (extraPaid === 1 ? '1 day' : (extraPaid + ' days'));
    }
    let dayWord = 'дней';
    const lastDigit = extraPaid % 10;
    const lastTwo = extraPaid % 100;
    if (lastTwo < 11 || lastTwo > 14) {
        if (lastDigit === 1) dayWord = 'день';
        else if (lastDigit >= 2 && lastDigit <= 4) dayWord = 'дня';
    }
    return '+' + extraPaid + ' ' + dayWord;
}
window.formatProtectionBadgeLabel = formatProtectionBadgeLabel;

function renderCompactMeta(daysSincePublish, activeTestersCount, isNew, userTestingDay, test, options) {
    options = options || {};
    var showTestersCount = options.showTestersCount !== false;
    const parts = [];
    if (test) {
        const sourceChip = getTestSourceChip(test);
        if (sourceChip) {
            parts.push(sourceChip);
        }
        const proposeMutualChip = buildProposeMutualChip(test);
        if (proposeMutualChip) {
            parts.push(proposeMutualChip);
        }
        if (test.app_status === 'archived') {
            var archiveLabel = test.archive_reason === 'afk' ? t.archivedAfkBadge : t.archivedBadge;
            var archiveToast = test.archive_reason === 'afk' ? (t.archivedAfkToast || '').replace(/'/g, "\\'") : '';
            var archiveOnclick = archiveToast ? "event.stopPropagation(); if(event.preventDefault)event.preventDefault(); showToast('" + archiveToast + "'); return false;" : 'event.stopPropagation()';
            parts.push('<button type="button" class="meta-chip accent-red" onclick="' + archiveOnclick + '">' + archiveLabel + '</button>');
        }
    }
    if (typeof daysSincePublish === 'number' && daysSincePublish >= 0) {
        const dayLabel = t.daysShort.replace('{days}', daysSincePublish);
        const tooltip = t.chipTooltipDays.replace('{days}', daysSincePublish);
        parts.push(`<button type="button" class="meta-chip" onclick="event.stopPropagation(); if(event.preventDefault)event.preventDefault(); showToast('${tooltip.replace(/'/g, "\\'")}'); return false;">${dayLabel}</button>`);
    }
    if (showTestersCount && typeof activeTestersCount === 'number') {
        const testerLabel = t.testersShort.replace('{count}', activeTestersCount);
        const tooltip = t.chipTooltipTesters.replace('{count}', activeTestersCount);
        parts.push(`<button type="button" class="meta-chip" onclick="event.stopPropagation(); if(event.preventDefault)event.preventDefault(); showToast('${tooltip.replace(/'/g, "\\'")}'); return false;">${testerLabel}</button>`);
    }
    if (typeof userTestingDay === 'number' && userTestingDay > 0) {
        const isScreenshot = isMandatoryScreenshotDay(userTestingDay,test);
        // Only control days carry an icon; regular days stay plain to reduce visual noise.
        const dayText = (isScreenshot ? '📸 ' : '') + t.myTestDayShort.replace('{days}', userTestingDay);
        const chipClass = isScreenshot ? 'meta-chip accent-orange' : 'meta-chip';
        parts.push(`<button type="button" class="${chipClass}" onclick="event.stopPropagation(); if(event.preventDefault)event.preventDefault(); showTestDayPopup(${userTestingDay}, ${test && test.is_external ? 'true' : 'false'}); return false;">${dayText}</button>`);
    }
    if (isNew) {
        parts.unshift(`<button type="button" class="meta-chip accent-green">${t.newBadge}</button>`);
    }
    if (test) {
        var screenshotBoostOffer = getScreenshotBoostOffer(test, userTestingDay);
        if (screenshotBoostOffer) {
            var screenshotBoostHint = window.t('screenshotBoostTesterChipHint', {
                amount: formatScreenshotBoostAmount(screenshotBoostOffer.reward),
            }, lang);
            parts.push('<button type="button" class="meta-chip accent-purple" onclick="event.stopPropagation(); if(event.preventDefault)event.preventDefault(); showToast(\'' +
                String(screenshotBoostHint || '').replace(/'/g, "\\'") +
                '\'); return false;" title="' + window.escapeHTML(screenshotBoostHint) + '">+$BUST</button>');
        }
        const reviewStatus = typeof window.getPlayReviewStatus === 'function'
            ? window.getPlayReviewStatus(test)
            : String(test.play_review_status || 'none').toLowerCase();
        const canShowReviewChip = !!(
            test.request_reviews && (window.LiveReviewQualityPolicy?.externalAllowed(test) ?? test.phase !== 'live')
            && (window.ReviewFlow || Number(userTestingDay || 0) >= 7)
            && String(test.progress_status || 'active').toLowerCase() === 'active'
        );
        if (canShowReviewChip) {
            let reviewLabel = window.t('playReviewChip', {}, lang);
            let reviewClass = 'meta-chip accent-yellow';
            const requiredWindow = test.required_review_window;
            if(window.ReviewCredits&&requiredWindow){const deadlineLabel=ReviewCredits.requiredLabel(requiredWindow);if(deadlineLabel)reviewLabel=deadlineLabel;if(requiredWindow.days_remaining<0)reviewClass='meta-chip accent-red';}
            if (window.ReviewFlow && ['draft_pending','ready','appeal'].includes(reviewStatus)&&!(reviewStatus==='ready'&&requiredWindow&&requiredWindow.is_open)) { reviewLabel = window.t('rvState_'+reviewStatus,{},lang); reviewClass='meta-chip accent-blue'; } else if (reviewStatus === 'pending') {
                reviewLabel = '⭐️ ' + window.t('playReviewDetailsPendingChip', {}, lang);
                reviewClass = 'meta-chip accent-blue';
            } else if (reviewStatus === 'approved') {
                reviewLabel = '⭐️ ' + window.t('playReviewDetailsCompletedChip', {}, lang);
                reviewClass = 'meta-chip accent-green';
            } else if (reviewStatus === 'rejected') {
                reviewLabel = '⭐️ ' + window.t('playReviewDetailsRejectedChip', {}, lang);
                reviewClass = 'meta-chip accent-red';
            }
            const showBufferNote=window.ReviewCredits&&requiredWindow&&requiredWindow.is_open&&requiredWindow.buffer_available&&reviewLabel===ReviewCredits.requiredLabel(requiredWindow)&&!requiredWindow.paused;
            parts.push(`<button type="button" class="${reviewClass}${showBufferNote?' rv-required-review-chip':''}" onclick="openPlayReviewModal(${Number(test.id)}, event)">${window.escapeHTML(reviewLabel)}${showBufferNote?'<small>'+window.escapeHTML(window.t('rvRequiredBufferShort',{},lang))+'</small>':''}</button>`);
        }
        if (isProjectSynced(test)) {
            const extraPaid = Number(test.paid_protection_days || test.purchased_protection_days || 0);
            const poolAmount = Number(test.protection_bust_pool || 0);
            const userTestingDayRaw = getResolvedTestingDay(test);
            const userTestingDay = typeof userTestingDayRaw === 'number' && userTestingDayRaw > 0 ? userTestingDayRaw : 1;
            const isPendingCompletion = !!test.is_pending_completion;
            const isInSafetyBuffer = isPendingCompletion || (userTestingDay >= 15 && userTestingDay > 14 + extraPaid);

            if (userTestingDay >= 15) {
                if (!isInSafetyBuffer) {
                    const protectedText = formatProtectionBadgeLabel(extraPaid, poolAmount, lang);
                    parts.push(`<button type="button" class="meta-chip accent-protection" onclick="event.stopPropagation(); if(event.preventDefault)event.preventDefault(); showToast('${(t.syncDoneText || '').replace(/'/g, "\\'")}'); return false;">${window.escapeHTML(protectedText)}</button>`);
                }
            }
        }
    }
    if (Array.isArray(options.extraParts)) {
        options.extraParts.forEach(function(part) {
            if (part) {
                parts.push(part);
            }
        });
    }
    if (parts.length === 0) {
        return '';
    }
    return `<div style="margin-bottom: 12px; display: flex; gap: 6px; flex-wrap: wrap; align-items: center;">${parts.join('')}</div>`;
}

function isRegularTestingPhaseCard(test) {
    if (!test || !!test.is_external) {
        return false;
    }
    const extraPaid = Number(test.paid_protection_days || test.purchased_protection_days || 0);
    const userTestingDay = getResolvedTestingDay(test);
    const isPendingCompletion = !!test.is_pending_completion;
    const isInSafetyBuffer = isPendingCompletion || (userTestingDay >= 15 && userTestingDay > 14 + extraPaid);
    if (isInSafetyBuffer) {
        return false;
    }
    const day = typeof userTestingDay === 'number' ? userTestingDay : 0;
    return day >= 1 && day <= 14;
}

function renderTestCardDetailsButton(testId) {
    const ariaLabel = window.escapeHTML(window.t('testCardDetailsBtnAria', {}, lang));
    return `<button type="button" class="btn-icon test-card-details-btn" aria-label="${ariaLabel}" onclick="openProjectDetailsModal(${Number(testId)}); event.stopPropagation();">`
        + '<svg class="test-card-details-btn__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'
        + '<circle cx="12" cy="5" r="1.9"></circle>'
        + '<circle cx="12" cy="12" r="1.9"></circle>'
        + '<circle cx="12" cy="19" r="1.9"></circle>'
        + '</svg></button>';
}

function isFirstDayGroupStepDone(test) {
    if (!test) return false;
    if (String(test.test_mode || '') === 'email_list') return true;
    const groupUrl = test.google_group_url || window.DEFAULT_GOOGLE_GROUP_URL || '';
    const isDefaultGroup = typeof isDefaultGoogleGroupUrl === 'function'
        ? isDefaultGoogleGroupUrl(groupUrl)
        : true;
    if (isDefaultGroup) {
        // Unknown status on boot is treated as joined to avoid a "not joined" flash.
        return !!_defaultGroupJoined || !_defaultGroupJoinedReady;
    }
    return typeof window.isCustomGroupJoined === 'function' && !!window.isCustomGroupJoined(test.id);
}

/**
 * First-day onboarding as a connected 3-step checklist.
 * Every step stays visible; completed ones collapse into a muted "done" row.
 */
function renderFirstDaySteps(test, safePackage, safeOwnerUsername) {
    const testId = Number(test.id);
    const groupUrl = test.google_group_url || window.DEFAULT_GOOGLE_GROUP_URL || 'https://groups.google.com/g/google-play-dev-test';
    const safeGroupUrl = escapeInlineJsString(groupUrl);
    const isEmailMode = String(test.test_mode || '') === 'email_list';
    const groupDone = isFirstDayGroupStepDone(test);
    const downloadDone = window.isFirstDayScreenshotVisible
        ? !!window.isFirstDayScreenshotVisible(testId)
        : false;

    const steps = [];
    if (!isEmailMode) {
        steps.push({
            key: 'group',
            done: groupDone,
            label: window.t('stepJoinGroup', {}, lang),
            onclick: `handleJoinGoogleGroupClick(${testId}, '${safeGroupUrl}', { rerender: true })`,
            side: `<button type="button" class="tstep__side" aria-label="${window.escapeHTML(window.t('stepCopyGroupAria', {}, lang))}" onclick="event.stopPropagation(); copyGroupUrl('${safeGroupUrl}')">📋</button>`,
        });
    }
    steps.push({
        key: 'download',
        done: downloadDone,
        locked: !isEmailMode && !groupDone,
        label: window.t('stepDownloadPlay', {}, lang),
        onclick: `handleFirstDownload(${testId}, '${safePackage}')`,
    });
    steps.push({
        key: 'screenshot',
        done: false,
        locked: !downloadDone,
        buttonId: `btn-confirm-${testId}`,
        label: window.t('stepSendScreenshot', {}, lang),
        onclick: `handleScreenshotAndConfirm(${testId}, '${safeOwnerUsername}')`,
    });

    const currentIndex = steps.findIndex(function(step) {
        return !step.done && !step.locked;
    });

    const rowsHtml = steps.map(function(step, index) {
        const stateClass = step.done
            ? 'is-done'
            : (step.locked ? 'is-locked' : (index === currentIndex ? 'is-current' : 'is-next'));
        const disabledAttrs = step.locked ? ' disabled aria-disabled="true"' : '';
        const buttonIdAttr = step.buttonId ? ` id="${step.buttonId}"` : '';
        return `
            <div class="tstep ${stateClass}" data-step-key="${step.key}">
                <button type="button"${buttonIdAttr} class="tstep__row" onclick="${step.onclick}"${disabledAttrs}>
                    <span class="tstep__marker" aria-hidden="true">
                        <span class="tstep__num">${index + 1}</span>
                        <svg class="tstep__check" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.4l3 3 6-6.4" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>
                    </span>
                    <span class="tstep__label">${window.escapeHTML(step.label)}</span>
                    <span class="tstep__arrow" aria-hidden="true">›</span>
                </button>
                ${step.side || ''}
            </div>
        `;
    }).join('');

    const emailNoteHtml = isEmailMode
        ? `<div class="tstep-note">
                <div class="tstep-note__title">${window.escapeHTML(window.t('emailStepNoteTitle', {}, lang))}</div>
                <div class="tstep-note__text">${window.escapeHTML(window.t('emailStepNoteText', {}, lang))}</div>
           </div>`
        : '';

    return `
        ${emailNoteHtml}
        <div class="tstep-flow" id="tstep-flow-${testId}">${rowsHtml}</div>
    `;
}

function openTelegramProfile(username, event) {
    if (event) {
        event.preventDefault();
        event.stopPropagation();
    }
    const cleanUsername = (username || '').replace('@', '').trim();
    if (!cleanUsername) {
        return false;
    }
    const url = `https://t.me/${cleanUsername}`;
    try {
        tg.openTelegramLink(url);
    } catch (error) {
        try {
            tg.openLink(url);
        } catch (fallbackError) {
            window.location.href = url;
        }
    }
    return true;
}

function contactIncomingAccessReporter(username, accessMode, currentLang) {
    const clean = String(username || '').trim().replace(/^@+/, '');
    if (!clean) return false;

    const langCode = currentLang || (typeof getLang === 'function' ? getLang() : 'ru');
    const isDefaultGoogleGroup = String(accessMode || '').trim().toLowerCase() === 'google_group';
    if (isDefaultGoogleGroup) {
        const groupMessage = '✅**Email Group for Console Add:**\ngoogle-play-dev-test@googlegroups.com';

        // Request clipboard access before opening Telegram: it preserves the user gesture
        // on mobile WebView while the native guide is displayed.
        try {
            if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                navigator.clipboard.writeText(groupMessage).catch(function() {});
            } else {
                const field = document.createElement('textarea');
                field.value = groupMessage;
                field.setAttribute('readonly', '');
                field.style.cssText = 'position:fixed;opacity:0;pointer-events:none;';
                document.body.appendChild(field);
                field.select();
                document.execCommand('copy');
                field.remove();
            }
        } catch (error) {
            console.warn('Could not copy the Google Group address:', error);
        }
    }

    const openChat = function() {
        if (typeof contactAccessTester === 'function') contactAccessTester(clean);
    };
    if (isDefaultGoogleGroup) {
        if (typeof window.closeCustomAlert === 'function') window.closeCustomAlert();
        const helperGuide = String(window.t('incomingAccessIssueHelperGuide', {}, langCode) || '').slice(0, 256);
        const telegram = window.tg || (window.Telegram && window.Telegram.WebApp) || (typeof tg !== 'undefined' ? tg : null);
        // Telegram keeps its native alert above the chat after openTelegramLink.
        // This only works when the message stays within the strict 256-char limit.
        openChat();
        if (telegram && typeof telegram.showAlert === 'function') {
            try {
                telegram.showAlert(helperGuide);
            } catch (error) {
                console.warn('Could not show access helper alert:', error);
            }
        }
    } else {
        openChat();
    }
    return false;
}

function renderIncomingAccessIssue(item, currentLang) {
    if (!item || !item.access_issue) return '';

    const langCode = currentLang || (typeof getLang === 'function' ? getLang() : 'ru');
    const modeKey = {
        email_list: 'incomingAccessIssueModeEmailList',
        custom_google_group: 'incomingAccessIssueModeCustomGroup',
        google_group: 'incomingAccessIssueModeGoogleGroup',
    }[String(item.access_issue_mode || '').toLowerCase()] || 'incomingAccessIssueModeGoogleGroup';
    // A report author cannot fix someone else's Play Console configuration.
    // Older cached cards may only carry reporter fields: do not use them as
    // an owner contact while the refreshed inbox is still loading.
    const issueContactUsername = String(item.access_issue_owner_username || item.access_issue_contact_username || '').trim().replace(/^@+/, '');
    const safeUsername = escapeInlineJsString(issueContactUsername);
    const title = window.escapeHTML(window.t('incomingAccessIssueTitle', {}, langCode));
    const mode = window.escapeHTML(window.t(modeKey, {}, langCode));
    const description = window.escapeHTML(window.t('incomingAccessIssueDescription', {}, langCode));
    const helpLabel = window.escapeHTML(window.t('incomingAccessIssueHelpLabel', {}, langCode));
    const karmaIcon = typeof window.karmaIconHtml === 'function'
        ? window.karmaIconHtml('incoming-access-issue__karma')
        : '<span class="incoming-access-issue__karma" aria-hidden="true">☯</span>';
    const contactHtml = issueContactUsername
        ? '<button type="button" class="incoming-access-issue__contact notranslate" ' +
            'aria-label="' + window.escapeHTML(window.t('incomingAccessIssueContactAria', { username: '@' + issueContactUsername }, langCode)) + '" ' +
            'onclick="event.stopPropagation(); contactIncomingAccessReporter(\'' + safeUsername + '\', \'' + escapeInlineJsString(String(item.access_issue_mode || '')) + '\', \'' + escapeInlineJsString(langCode) + '\');">' +
                '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20.7 4.2 3.9 10.7c-1.15.46-1.14 1.1-.21 1.39l4.31 1.35 1.67 5.1c.2.56.1.78.7.78.46 0 .66-.2.92-.44l2.09-2.03 4.35 3.22c.8.44 1.38.21 1.58-.75l2.86-13.48c.29-1.18-.45-1.72-1.54-1.22ZM8.67 13.2l9.72-6.14c.49-.3.94-.14.57.19l-8.33 7.52-.33 3.5-1.63-5.07Z" fill="currentColor"/></svg>' +
                '<span>@' + window.escapeHTML(issueContactUsername) + '</span>' +
            '</button>'
        : '';

    return '<aside class="incoming-access-issue" role="status">' +
        '<div class="incoming-access-issue__head">' +
            '<span class="incoming-access-issue__title">' + karmaIcon + title + '</span>' +
            '<span class="incoming-access-issue__mode notranslate">' + mode + '</span>' +
        '</div>' +
        '<p>' + description + '</p>' +
        (contactHtml ? '<div class="incoming-access-issue__foot"><span>' + helpLabel + '</span>' + contactHtml + '</div>' : '') +
    '</aside>';
}

function renderIncomingOffers() {
    if (!arguments[0] && !isTabVisible('tests')) {
        if (_offersTimerId) {
            clearInterval(_offersTimerId);
            _offersTimerId = null;
        }
        return;
    }
    if (window.LiveExchanges && !window.LiveExchanges.legacyReady()) { window.LiveExchanges.load(); return; }
    const section = document.getElementById('offers-section');
    const carousel = document.getElementById('offers-carousel');
    if (!section || !carousel) return;

    if (_offersTimerId) {
        clearInterval(_offersTimerId);
        _offersTimerId = null;
    }

    const pending = (typeof getVisibleIncomingMutualOffers === 'function'
        ? getVisibleIncomingMutualOffers()
        : (incomingOffers || []).filter((offer) => !!offer && offer.status === 'pending'))
        .filter((offer) => !(window.LiveExchanges && window.LiveExchanges.managed(offer.offer_id)));
    const isLoading = !!_offersInFlight;

    if (!pending.length) {
        if (isLoading && !_offersLoadedOnce) {
            showSkeleton('offers-carousel');
            if (typeof syncIncomingApplicationsSection === 'function') syncIncomingApplicationsSection();
            return;
        }
        if (_offersLoadError && !_offersLoadedOnce) {
            showRetry('offers-carousel', 'loadIncomingOffers()');
            if (typeof syncIncomingApplicationsSection === 'function') syncIncomingApplicationsSection();
            return;
        }
        carousel.innerHTML = '';
        if (typeof syncIncomingApplicationsSection === 'function') syncIncomingApplicationsSection();
        return;
    }

    carousel.innerHTML = pending.map((offer) => {
        const username = (offer.proposer_username || '').replace(/@/g, '');
        const safeUsername = escapeInlineJsString(username);
        const fullName = String(offer.proposer_full_name || '').trim();
        const handle = username ? ('@' + username) : '';
        const primaryName = window.escapeHTML(fullName || handle || window.t('idLabel', { id: offer.proposer_id }, lang));
        const secondaryName = (fullName && handle)
            ? ('<div class="bounty-app-handle notranslate">' + window.escapeHTML(handle) + '</div>')
            : '';
        const remain = formatOfferRemaining(offer.created_at);
        if (!remain && Number.isFinite(Date.parse(offer.created_at)) && typeof _showOfferDecisionError === 'function'
            && !_offerTerminalErrors[String(offer.offer_id)]) {
            _showOfferDecisionError(offer.offer_id, 'offer_expired', {}, { notify: false });
        }
        const leftTimeText = window.t('offerTimeLeftValue', { hours: remain ? remain.hours : 0, minutes: remain ? remain.minutes : 0 }, lang);
        const expireText = remain ? window.t('bountyAppTimeLeftShort', { time: leftTimeText }, lang)
            : window.t(Number.isFinite(Date.parse(offer.created_at)) ? 'err_offer_expired' : 'offerTimeUnknown', {}, lang);
        const targetAppName = offer.target_app_name || window.t('unknownLabel', {}, lang);
        const proposerAppName = offer.proposer_app_name || window.t('unknownLabel', {}, lang);

        // Reliability tone (reuses bounty logic with proposer_ fields)
        const relStatus = String(offer.proposer_reliability_status || 'newbie').toLowerCase();
        const relIndex = offer.proposer_reliability_index;
        let tone = 'neutral';
        if (relStatus !== 'newbie' && relIndex != null && relIndex !== '') {
            const relVal = Number(relIndex);
            if (Number.isFinite(relVal)) {
                if (relStatus === 'expert' || relStatus === 'active' || relVal >= 85) tone = 'good';
                else if (relStatus === 'basic' || relStatus === 'minimal' || relVal >= 65) tone = 'warn';
                else tone = 'bad';
            }
        }

        // Reliability metric value for 3rd card
        let relMetricVal;
        if (relStatus === 'newbie' || relIndex == null || relIndex === '') {
            relMetricVal = window.t('bountyAppReliabilityNewbieShort', {}, lang) || (lang === 'ru' ? 'Новичок' : 'Newbie');
        } else {
            const relVal = Number(relIndex);
            relMetricVal = Number.isFinite(relVal) ? (Math.round(relVal) + '%') : (window.t('bountyAppReliabilityNewbieShort', {}, lang) || 'Новичок');
        }

        // Contribution breakdown line under username
        const bugsCount = Number(offer.proposer_bugs_count || 0);
        const ideasCount = Number(offer.proposer_ideas_count || 0);
        const reviewsCount = Number(offer.proposer_play_reviews_count || 0);
        const contribLine = window.t('bountyAppContribBreakdown', {
            bugs: bugsCount,
            ideas: ideasCount,
            reviews: reviewsCount,
        }, lang) || (`🐞 ${bugsCount} багов | 💡 ${ideasCount} реком. | 📝 ${reviewsCount} отзывов`);

        // Avatar
        const avatarName = String(fullName || handle || ('#' + (offer.proposer_id || 0))).trim();
        const avatarUrl = offer.proposer_avatar_url || '';
        const avatarHtml = typeof renderIcon === 'function'
            ? renderIcon(avatarName, avatarUrl)
            : (typeof getAvatar === 'function' ? getAvatar(avatarName) : '<div class="avatar">' + window.escapeHTML(avatarName.charAt(0).toUpperCase() || '?') + '</div>');

        // Metrics
        const karmaVal = typeof formatAmountValue === 'function'
            ? formatAmountValue(offer.proposer_karma || 0, 1)
            : String(offer.proposer_karma || 0);
        const fullCycles = Number(offer.proposer_completed_full_cycles || 0);

        const dossierLabel = window.escapeHTML(window.t('bountyAppOpenDossier', {}, lang));
        const dossierSvg = typeof _bountyDossierIconSvg === 'function' ? _bountyDossierIconSvg() : '';
        const decisionError = typeof _offerDecisionErrors !== 'undefined' ? _offerDecisionErrors[String(offer.offer_id)] : '';
        const terminalError = typeof _offerTerminalErrors !== 'undefined' && _offerTerminalErrors[String(offer.offer_id)];
        const needsShortConfirm = !terminalError && (
            !!offer.requires_obligation_confirm ||
            (Number(offer.target_sync_day || 0) >= 1 && offer.target_days_remaining != null && Number(offer.target_days_remaining) <= 5)
        );
        const shortRemDays = Math.max(0, Number(offer.target_days_remaining ?? 0));
        const shortGuardHtml = needsShortConfirm ? (
            '<div class="offer-short-guard" data-offer-short-guard="' + offer.offer_id + '">' +
                '<div class="offer-short-guard-title">⚠️ ' + window.escapeHTML(window.t('offerShortRemainingTitle', { days: shortRemDays }, lang)) + '</div>' +
                '<label class="offer-short-guard-check">' +
                    '<input type="checkbox" data-offer-short-confirm="' + offer.offer_id + '" onchange="toggleOfferShortConfirm(' + offer.offer_id + ', this.checked)">' +
                    '<span>' + window.escapeHTML(window.t('offerShortRemainingCheckbox', {}, lang)) + '</span>' +
                '</label>' +
            '</div>'
        ) : '';

        return '' +
            '<div class="offer-card bounty-app-card mutual-offer-card" data-offer-id="' + offer.offer_id + '">' +
                '<div class="bounty-app-head">' +
                    '<div class="bounty-app-badge">' +
                        '<span class="bounty-app-badge-label">' + window.escapeHTML(window.t('mutualOfferChip', {}, lang)) + '</span>' +
                    '</div>' +
                    '<div class="bounty-app-ttl offer-expire">' + window.escapeHTML(expireText) + '</div>' +
                '</div>' +
                '<div class="bounty-app-identity">' +
                    '<div class="bounty-app-avatar-wrap" role="button" tabindex="0" aria-label="' + dossierLabel + '" ' +
                        'onclick="openTesterDossier(\'' + safeUsername + '\', ' + Number(offer.proposer_id || 0) + ', ' + Number(offer.target_app_id || 0) + '); event.stopPropagation();">' +
                        avatarHtml +
                    '</div>' +
                    '<div class="bounty-app-identity-main" role="button" tabindex="0" ' +
                        'onclick="openTesterDossier(\'' + safeUsername + '\', ' + Number(offer.proposer_id || 0) + ', ' + Number(offer.target_app_id || 0) + '); event.stopPropagation();">' +
                        '<div class="bounty-app-name notranslate">' + primaryName + '</div>' +
                        secondaryName +
                        '<div class="bounty-app-signal bounty-app-signal--neutral">' +
                            '<span>' + window.escapeHTML(contribLine) + '</span>' + (window.LivePartnerUI?LivePartnerUI.contribution({contribution_score:offer.proposer_contribution_score,bugs_count:bugsCount,ideas_count:ideasCount,play_reviews_count:reviewsCount,five_screens_count:offer.proposer_five_screens_count,text_reports_count:offer.proposer_text_reports_count,video_reports_count:offer.proposer_video_reports_count}):'') +
                        '</div>' +
                    '</div>' +
                    '<button type="button" class="bounty-app-dossier-btn" title="' + dossierLabel + '" aria-label="' + dossierLabel + '" ' +
                        'onclick="openTesterDossier(\'' + safeUsername + '\', ' + Number(offer.proposer_id || 0) + ', ' + Number(offer.target_app_id || 0) + '); event.stopPropagation();">' +
                        dossierSvg +
                    '</button>' +
                '</div>' +
                '<div class="bounty-app-metrics">' +
                    '<div class="bounty-app-metric">' +
                        '<div class="bounty-app-metric-label">' + window.escapeHTML(window.t('bountyAppMetricKarma', {}, lang)) + '</div>' +
                        '<div class="bounty-app-metric-value notranslate">' + window.escapeHTML(karmaVal) + '</div>' +
                    '</div>' +
                    '<div class="bounty-app-metric">' +
                        '<div class="bounty-app-metric-label">' + window.escapeHTML(window.t('bountyAppMetricTests', {}, lang)) + '</div>' +
                        '<div class="bounty-app-metric-value notranslate">' + fullCycles + '</div>' +
                    '</div>' +
                    '<div class="bounty-app-metric">' +
                        '<div class="bounty-app-metric-label">' + window.escapeHTML(window.t('bountyAppMetricReliability', {}, lang) || 'Надёжность') + '</div>' +
                        '<div class="bounty-app-metric-value notranslate">' + window.escapeHTML(relMetricVal) + '</div>' +
                    '</div>' +
                '</div>' +
                '<div class="bounty-app-project-row">' +
                    '<span class="bounty-app-project-label">' + window.escapeHTML(window.t('mutualOfferTargetProject', {}, lang)) + '</span>' +
                    '<span class="bounty-app-project-name notranslate">' + window.escapeHTML(targetAppName) + '</span>' +
                '</div>' +
                '<div class="bounty-app-project-row">' +
                    '<span class="bounty-app-project-label">' + window.escapeHTML(window.t('mutualOfferSwapProject', {}, lang)) + '</span>' +
                    '<span class="bounty-app-project-name notranslate">' + window.escapeHTML(proposerAppName) + '</span>' +
                '</div>' +
                (window.LivePartnerUI?LivePartnerUI.html(offer.partner,{duration_days:14,install_source:'link'}):'') +
                shortGuardHtml +
                '<div class="action-row bounty-app-actions">' +
                    (terminalError ? renderOfferDismissButton(offer.offer_id) :
                    '<button type="button" class="btn bounty-app-accept-btn" onclick="decideOffer(' + offer.offer_id + ', \'accept\', event)"' + (needsShortConfirm ? ' disabled data-short-guard-locked="1"' : '') + '>' +
                        window.escapeHTML(window.t('bountyAppAcceptBtn', {}, lang)) +
                    '</button>' +
                    '<button type="button" class="btn bounty-app-reject-btn" onclick="decideOffer(' + offer.offer_id + ', \'reject\', event)">' +
                        window.escapeHTML(window.t('bountyAppRejectBtn', {}, lang)) +
                    '</button>') +
                '</div>' +
                (window.AutoAcceptFilters ? AutoAcceptFilters.reasonsHtml(offer.auto_accept_reasons) : '') +
                renderIncomingAccessIssue(offer, lang) +
                (decisionError ? '<p class="offer-decision-error" role="alert">' + window.escapeHTML(decisionError) + '</p>' : '') +
            '</div>';
    }).join('');

    if (typeof syncIncomingApplicationsSection === 'function') syncIncomingApplicationsSection();

    _offersTimerId = setInterval(() => {
        const section = document.getElementById('offers-section');
        if (!section || section.style.display === 'none') {
            clearInterval(_offersTimerId);
            _offersTimerId = null;
            return;
        }
        let hasExpired = false;
        pending.forEach((offer) => {
            const card = section.querySelector(`.offer-card[data-offer-id="${offer.offer_id}"]`);
            if (!card) return;
            const expireEl = card.querySelector('.offer-expire');
            const remain = formatOfferRemaining(offer.created_at);
            if (!remain) {
                hasExpired = true;
                if (Number.isFinite(Date.parse(offer.created_at))) {
                    if (expireEl) expireEl.textContent = window.t('err_offer_expired', {}, lang);
                    if (typeof _showOfferDecisionError === 'function' && !_offerTerminalErrors[String(offer.offer_id)]) {
                        _showOfferDecisionError(offer.offer_id, 'offer_expired', {}, { notify: false });
                    }
                }
                return;
            }
            if (expireEl) {
                const leftTimeText = window.t('offerTimeLeftValue', { hours: remain.hours, minutes: remain.minutes }, lang);
                const nextExpireText = window.t('offerTimeLeft', { time: leftTimeText }, lang);
                if (expireEl.textContent !== nextExpireText) expireEl.textContent = nextExpireText;
            }
        });

        if (hasExpired) {
            clearInterval(_offersTimerId);
            _offersTimerId = null;
        }
    }, 30000);
}

function formatKarmaValue(value) {
    var safe = Number(value);
    if (!Number.isFinite(safe)) return '0.0';
    return safe.toFixed(1);
}

function getExternalCurrentTestingDay(record) {
    var explicitDay = Number(record && record.testing_days || 0) || 0;
    if (explicitDay > 0) {
        return Math.max(1, explicitDay);
    }

    if (record && record.start_date) {
        var computedDay = Number(getUserTestingDay(record.start_date) || 0);
        if (computedDay > 0) {
            return Math.max(1, computedDay);
        }
    }

    var lastCompletedDay = Number(record && record.external_last_completed_control_day || 0) || 0;
    return Math.max(1, lastCompletedDay || 1);
}

function isExternalControlDayDue(test) {
    if (!test || !test.is_external) {
        return false;
    }
    return isMandatoryScreenshotDay(getExternalCurrentTestingDay(test),test);
}

function getExternalDisplayTestingDay(record) {
    return getExternalCurrentTestingDay(record);
}

function renderExternalPost14ChoiceBlock(test) {
    if (!test) {
        return '';
    }
    var actualDay = getExternalCurrentTestingDay(test);
    return `
        <div class="external-post14-banner">
            <div class="external-post14-title">${window.escapeHTML(window.t('externalProjectPost14Banner', { day: actualDay }, lang))}</div>
            <div class="external-post14-subtitle">${window.escapeHTML(window.t('externalProjectPost14Hint', {}, lang))}</div>
            <div class="action-row external-tests-actions external-tests-actions-post14">
                <button type="button" class="btn btn-secondary" onclick="cancelExternalTestingFromUi(${Number(test.id || 0)}, event)">
                    ${window.escapeHTML(window.t('externalProjectFinishTestBtn', {}, lang))}
                </button>
                <button type="button" class="btn" onclick="activateExternalContinueModeFromUi(${Number(test.id || 0)}, event)">
                    ${window.escapeHTML(window.t('externalProjectContinueBtn', {}, lang))}
                </button>
            </div>
        </div>
    `;
}

function getNextExternalControlDayMeta(test) {
    var controlDays = [1, 4, 7, 10, 14];
    var currentDay = getExternalCurrentTestingDay(test);
    var lastCompletedDay = Number(test && test.external_last_completed_control_day || 0);
    var nextControlDay = 0;

    if (isMandatoryScreenshotDay(currentDay,test) && lastCompletedDay < currentDay) {
        return {
            currentDay: currentDay,
            nextControlDay: currentDay,
            daysLeft: 0,
        };
    }

    controlDays.some(function(day) {
        if (day > currentDay) {
            nextControlDay = day;
            return true;
        }
        return false;
    });

    return {
        currentDay: currentDay,
        nextControlDay: nextControlDay,
        daysLeft: nextControlDay > 0 ? Math.max(0, nextControlDay - currentDay) : 0,
    };
}

var _externalContinueModeState = null;
var _externalContinueModeStorageKey = 'devtest_external_continue_mode_v1';

function _loadExternalContinueModeState() {
    if (_externalContinueModeState && typeof _externalContinueModeState === 'object') {
        return _externalContinueModeState;
    }
    try {
        var raw = localStorage.getItem(_externalContinueModeStorageKey);
        var parsed = raw ? JSON.parse(raw) : {};
        _externalContinueModeState = parsed && typeof parsed === 'object' ? parsed : {};
    } catch (error) {
        _externalContinueModeState = {};
    }
    return _externalContinueModeState;
}

function _persistExternalContinueModeState() {
    try {
        var state = _loadExternalContinueModeState();
        if (!state || !Object.keys(state).length) {
            localStorage.removeItem(_externalContinueModeStorageKey);
            return;
        }
        localStorage.setItem(_externalContinueModeStorageKey, JSON.stringify(state));
    } catch (error) {}
}

function getExternalContinueModeKey(test) {
    var progressId = Number(test && test.progress_id || 0);
    var startDate = String(test && test.start_date || '').trim();
    if (progressId <= 0 || !startDate) return '';
    return String(progressId) + ':' + startDate;
}

function syncExternalContinueModeState() {
    if (typeof _testsLoadedOnce !== 'undefined' && !_testsLoadedOnce) {
        return;
    }
    var state = _loadExternalContinueModeState();
    var tests = Array.isArray(myTests) ? myTests : [];
    if (!tests.length) {
        return;
    }
    var validKeys = {};
    var didChange = false;

    tests.forEach(function(test) {
        if (!test || !test.is_external) return;
        var key = getExternalContinueModeKey(test);
        if (!key) return;
        validKeys[key] = true;
    });

    Object.keys(state).forEach(function(key) {
        if (!validKeys[key]) {
            delete state[key];
            didChange = true;
        }
    });

    if (didChange) {
        _persistExternalContinueModeState();
    }
}

function isExternalContinueModeEnabled(test) {
    if (!test || !test.is_external) return false;
    var meta = getNextExternalControlDayMeta(test);
    if (meta.nextControlDay) return false;
    var key = getExternalContinueModeKey(test);
    if (!key) return false;
    return !!_loadExternalContinueModeState()[key];
}

function setExternalContinueModeEnabled(test, enabled) {
    var key = getExternalContinueModeKey(test);
    if (!key) return;
    var state = _loadExternalContinueModeState();
    if (enabled) {
        state[key] = true;
    } else {
        delete state[key];
    }
    _persistExternalContinueModeState();
}

function activateExternalContinueModeFromUi(testId, event) {
    if (event) {
        event.preventDefault();
        event.stopPropagation();
    }
    var test = getExternalProjectTest(testId);
    if (!test || !getExternalStatusPresentation(test).isPostControlWindow) return;

    setExternalContinueModeEnabled(test, true);
    if (tg.HapticFeedback) tg.HapticFeedback.impactOccurred('light');
    renderTests(true);
}

function getExternalStatusPresentation(test) {
    var meta = getNextExternalControlDayMeta(test);
    var isDoneToday = String(test && test.status || '') === 'done';
    var lastCheckDate = String(test && test.last_check_date || '').trim();
    var statusText = '';
    var substatusText = '';
    var lastCheckinText = lastCheckDate
        ? window.t('externalTestsLastCheckin', { date: formatDdMmYyyy(lastCheckDate) }, lang)
        : '';

    if (isDoneToday) {
        statusText = window.t('externalProjectCheckedTodayBtn', {}, lang);
        substatusText = meta.nextControlDay
            ? window.t('externalTestsNextControlDay', { day: meta.nextControlDay, count: meta.daysLeft }, lang)
            : window.t('externalTestsAllControlsDone', {}, lang);
    } else if (test && isExternalControlDayDue(test)) {
        statusText = window.t('externalTestsControlDayDue', { day: meta.currentDay }, lang);
    } else if (meta.nextControlDay) {
        statusText = window.t('externalTestsNextControlDay', { day: meta.nextControlDay, count: meta.daysLeft }, lang);
    } else {
        statusText = window.t('externalTestsAllControlsDone', {}, lang);
    }

    return {
        meta: meta,
        statusText: statusText,
        substatusText: substatusText,
        lastCheckinText: lastCheckinText,
        isDoneToday: isDoneToday,
        isPostControlWindow: !meta.nextControlDay,
    };
}

function isExternalNormalCheckinDay(test) {
    if (!test || String(test.status || '') === 'done') {
        return false;
    }
    return !isExternalControlDayDue(test);
}

function getExternalConfirmButtonClasses(test, includeSplitMain) {
    var classes = ['btn', 'external-tests-confirm-btn'];
    if (includeSplitMain !== false) {
        classes.push('split-btn-main');
    }
    if (String(test && test.status || '') === 'done') {
        classes.push('is-tested');
    } else if (isExternalNormalCheckinDay(test)) {
        classes.push('external-tests-confirm-ready');
    }
    return classes.join(' ');
}

function renderExternalContinuedActions(test, safePackageInline, ownerUsername) {
    if (!test || String(test.status || '') === 'done') {
        return '';
    }
    var safeOwner = escapeInlineJsString(ownerUsername || '');
    return `
        <div class="action-row external-tests-actions" id="external-test-actions-${Number(test.id || 0)}">
            <button class="btn btn-secondary external-tests-open-btn" onclick="event.stopPropagation(); startTimer(${Number(test.id || 0)}, '${safePackageInline}', false, '')">
                ${window.escapeHTML(t.openBtn)}
            </button>
            <div class="split-btn-group external-tests-confirm-group" onclick="event.stopPropagation();">
                <button id="btn-confirm-${Number(test.id || 0)}" class="${getExternalConfirmButtonClasses(test)}" onclick="sendExternalDailyCheckinFromUi(${Number(test.id || 0)}, event)">
                    ${window.escapeHTML(window.t('externalProjectCheckinBtn', {}, lang))}
                </button>
                <button type="button" class="btn external-tests-attach-btn split-btn-options" onclick="openExternalCheckinOptionsModal(${Number(test.id || 0)}, '${safeOwner}', event)" aria-label="${window.escapeHTML(window.t('externalProjectAttachmentAria', {}, lang))}">${window.escapeHTML(window.t('externalProjectAttachmentBtn', {}, lang))}</button>
            </div>
        </div>
    `;
}

function renderExternalGuestTestsSection() {
    var section = document.getElementById('external-tests-section');
    var countNode = document.getElementById('external-tests-count');
    var titleNode = document.getElementById('t-externalTestsSectionTitle');
    var infoLinkNode = document.getElementById('t-externalTestsInfoLink');
    var scrollWrap = document.getElementById('external-tests-scroll-wrap');
    var list = document.getElementById('external-tests-list');

    if (!section || !countNode || !list) {
        return 0;
    }

    if (titleNode) titleNode.textContent = window.t('externalTestsSectionTitle', {}, lang);
    if (infoLinkNode) infoLinkNode.textContent = window.t('guestTestsInfoLink', {}, lang);

    var externalTests = (Array.isArray(myTests) ? myTests : []).filter(function(test) {
        return !!test
            && !!test.is_external
            && shouldKeepExternalTestInVoluntarySection(test)
            && String(test.progress_status || 'active').toLowerCase() === 'active';
    });
    externalTests = externalTests.filter(function(test) {
        return String(test.status || '') !== 'done';
    }).concat(externalTests.filter(function(test) {
        return String(test.status || '') === 'done';
    }));

    if (!externalTests.length) {
        section.style.display = 'none';
        countNode.textContent = '0';
        list.innerHTML = '';
        return 0;
    }

    section.style.display = 'block';
    countNode.textContent = String(externalTests.length);
    var guestHeader = section.querySelector('.external-tests-section__header');
    if (guestHeader) {
        guestHeader.setAttribute(
            'aria-expanded',
            section.classList.contains('is-collapsed') ? 'false' : 'true'
        );
    }
    list.classList.toggle('single-row', externalTests.length <= 2);
    list.classList.toggle('single-card', externalTests.length === 1);
    if (scrollWrap) {
        scrollWrap.classList.toggle('is-single', externalTests.length === 1);
    }
    list.innerHTML = externalTests.map(function(test) {
        var statusMeta = getExternalStatusPresentation(test);
        var meta = statusMeta.meta;
        var isDoneToday = statusMeta.isDoneToday;
        var isContinuedExternal = isExternalContinueModeEnabled(test);
        var showPost14Choice = statusMeta.isPostControlWindow && !isContinuedExternal && !isDoneToday;
        var displayDay = getExternalDisplayTestingDay(test);
        var safeName = window.escapeHTML(test.name || test.package || window.t('unknownLabel', {}, lang));
        var safePackage = window.escapeHTML(test.package || test.external_package_name || '');
        var safePackageInline = escapeInlineJsString(test.package || test.external_package_name || '');
        var ownerUsername = String(test.owner_username || '').trim().replace(/^@+/, '');
        var safeOwnerUsernameInline = escapeInlineJsString(ownerUsername);
        var ownerLabel = ownerUsername
            ? '@' + ownerUsername
            : window.t('guestInviteOwnerMissing', {}, lang);
        var ownerSubtitleHtml = ownerUsername
            ? `<button type="button" class="card-subtitle external-tests-owner-subtitle external-tests-owner-link notranslate" onclick="event.stopPropagation(); return openTelegramProfile('${safeOwnerUsernameInline}', event)">${window.escapeHTML(ownerLabel)}</button>`
            : `<div class="card-subtitle external-tests-owner-subtitle">${window.escapeHTML(ownerLabel)}</div>`;
        var dayChipHtml = `<span class="meta-chip">${window.escapeHTML(window.t('externalTrackDayLabel', { day: displayDay }, lang))}</span>`;
        var originChipHtml = (!!test.is_external && !!String(test.external_source || '').trim())
            ? renderGuestOriginChip(test.external_source)
            : '';
        var chipsHtml = (originChipHtml || dayChipHtml)
            ? `<div class="external-tests-chips">${originChipHtml}${dayChipHtml}</div>`
            : '';
        var primaryActionLabel = statusMeta.isPostControlWindow && !isContinuedExternal
            ? window.t('externalProjectContinueBtn', {}, lang)
            : window.t('externalProjectCheckinBtn', {}, lang);
        var primaryActionClick = statusMeta.isPostControlWindow && !isContinuedExternal
            ? `activateExternalContinueModeFromUi(${Number(test.id || 0)}, event)`
            : `sendExternalDailyCheckinFromUi(${Number(test.id || 0)}, event)`;
        var phaseDoneNotice = !meta.nextControlDay;
        var statusExtraClass = (phaseDoneNotice && !isDoneToday) ? ' external-tests-status--phase-done' : '';
        var substatusExtraClass = (phaseDoneNotice && isDoneToday) ? ' external-tests-status--phase-done' : '';
        var lastCheckinHtml = statusMeta.lastCheckinText
            ? `<div class="external-tests-last-checkin">${window.escapeHTML(statusMeta.lastCheckinText)}</div>`
            : '';
        var actionsHtml = '';
        if (!isDoneToday) {
            if (showPost14Choice) {
                actionsHtml = renderExternalPost14ChoiceBlock(test);
            } else if (isContinuedExternal) {
                actionsHtml = renderExternalContinuedActions(test, safePackageInline, ownerUsername);
            } else {
                var attachButtonHtml = `<button type="button" class="btn external-tests-attach-btn split-btn-options" onclick="openExternalCheckinOptionsModal(${Number(test.id || 0)}, '${escapeInlineJsString(ownerUsername)}', event)" aria-label="${window.escapeHTML(window.t('externalProjectAttachmentAria', {}, lang))}">${window.escapeHTML(window.t('externalProjectAttachmentBtn', {}, lang))}</button>`;
                actionsHtml = `
                    <div class="action-row external-tests-actions" id="external-test-actions-${Number(test.id || 0)}">
                        <button class="btn btn-secondary external-tests-open-btn" onclick="event.stopPropagation(); startTimer(${Number(test.id || 0)}, '${safePackageInline}', false, '')">
                            ${window.escapeHTML(t.openBtn)}
                        </button>
                        <div class="split-btn-group external-tests-confirm-group" onclick="event.stopPropagation();">
                            <button id="btn-confirm-${Number(test.id || 0)}" class="${getExternalConfirmButtonClasses(test)}" onclick="${primaryActionClick}">
                                ${window.escapeHTML(primaryActionLabel)}
                            </button>
                            ${attachButtonHtml}
                        </div>
                    </div>
                `;
            }
        }

        return `
            <div class="card card-external-tracking external-tests-card${isDoneToday ? ' is-tested' : ''}" id="external-test-card-${Number(test.id || 0)}">
                <div class="card-header external-tests-card-header" onclick="openProjectDetailsModal(${test.id})" style="cursor: pointer; user-select: none;">
                    <div class="card-header-main">
                        ${renderTestAvatarWithPhaseBadge(test, lang)}
                        <div class="card-info" onclick="openProjectDetailsModal(${test.id}); event.stopPropagation();" style="cursor: pointer;">
                            <div class="card-title notranslate">${safeName}</div>
                            ${ownerSubtitleHtml}
                        </div>
                    </div>
                    <div onclick="event.stopPropagation();" style="display: flex; align-items: center;">
                        ${renderTestCardDetailsButton(test.id)}
                    </div>
                </div>
                ${chipsHtml}
                ${showPost14Choice ? '' : `<div class="external-tests-status${statusExtraClass}">${window.escapeHTML(statusMeta.statusText)}</div>`}
                ${showPost14Choice || !statusMeta.substatusText ? '' : `<div class="external-tests-substatus${substatusExtraClass}">${window.escapeHTML(statusMeta.substatusText)}</div>`}
                ${actionsHtml}
                ${lastCheckinHtml}
            </div>
        `;
    }).join('');

    return externalTests.length;
}

function getPageScrollY() {
    var se = document.scrollingElement || document.documentElement;
    var y = 0;
    if (typeof window.scrollY === 'number') y = window.scrollY;
    else if (typeof window.pageYOffset === 'number') y = window.pageYOffset;
    if (!y && se) y = Number(se.scrollTop || 0);
    if (!y && document.body) y = Number(document.body.scrollTop || 0);
    return y;
}

function setPageScrollY(y) {
    var next = Math.max(0, Number(y || 0));
    if (typeof window.scrollTo === 'function') {
        try { window.scrollTo(0, next); } catch (e) {}
    }
    var se = document.scrollingElement || document.documentElement;
    if (se) se.scrollTop = next;
    if (document.body) document.body.scrollTop = next;
}

var _testsScrollResumeGeneration = 0;

function cancelTestsScrollResume() {
    window._resumeTestsScrollY = undefined;
    _testsScrollResumeGeneration++;
}

function getTestsScrollResumeToken() {
    return typeof window._resumeTestsScrollY === 'number' ? _testsScrollResumeGeneration : null;
}

// A delayed refresh must never override newer, explicit user navigation.
if (!window._testsScrollResumeListenersBound) {
    window._testsScrollResumeListenersBound = true;
    ['wheel', 'touchstart', 'pointerdown'].forEach(function(type) {
        document.addEventListener(type, function() {
            if (!document.hidden) cancelTestsScrollResume();
        }, {passive:true, capture:true});
    });
    document.addEventListener('keydown', function(event) {
        if (['ArrowDown','ArrowUp','PageDown','PageUp','Home','End',' '].indexOf(event.key) !== -1) cancelTestsScrollResume();
    }, true);
}

function rememberTestsScrollForResume() {
    if (!isTabVisible('tests')) {cancelTestsScrollResume(); return;}
    // Keep the pre-store position if visibilitychange fires after opening it.
    if (typeof window._resumeTestsScrollY === 'number') return;
    window._resumeTestsScrollY = getPageScrollY();
    _testsScrollResumeGeneration++;
}

function restoreTestsScrollAfterResume(expectedToken) {
    if (!isTabVisible('tests')) {cancelTestsScrollResume(); return;}
    if (document.hidden) return;
    if (expectedToken != null && expectedToken !== _testsScrollResumeGeneration) return;
    if (expectedToken === null) return;
    if (typeof window._resumeTestsScrollY !== 'number') return;
    var y = window._resumeTestsScrollY;
    var generation = _testsScrollResumeGeneration;
    window._resumeTestsScrollY = undefined; // Consume once, not for another 1.2 s.
    setPageScrollY(y);
    requestAnimationFrame(function() {
        if (generation === _testsScrollResumeGeneration && isTabVisible('tests')) setPageScrollY(y);
    });
}

function captureTestsViewportAnchor() {
    if (!isTabVisible('tests')) return null;
    if (typeof window._resumeTestsScrollY === 'number') {
        return { scrollY: window._resumeTestsScrollY, id: null, top: 0, inDone: false, resume: true, resumeToken: getTestsScrollResumeToken() };
    }
    const scrollY = getPageScrollY();
    const tab = document.getElementById('tab-tests');
    if (!tab) return { scrollY: scrollY, id: null, top: 0, inDone: false };
    const done = document.getElementById('done-list');
    const cards = Array.from(tab.querySelectorAll('.card[id^="test-card-"]'));
    const anchor = cards.find(function(card) {
        const rect = card.getBoundingClientRect();
        return rect.bottom > 80 && rect.top < ((window.innerHeight || 0) - 80);
    });
    if (!anchor) return { scrollY: scrollY, id: null, top: 0, inDone: false };
    return {
        scrollY: scrollY,
        id: anchor.id,
        top: anchor.getBoundingClientRect().top,
        inDone: !!(done && done.contains(anchor)),
        containerId: (anchor.closest('#tests-list, #done-list, #pending-release-list') || {}).id,
    };
}

function restoreTestsViewportAnchor(anchor) {
    if (!anchor || !isTabVisible('tests')) return;
    if (anchor.resume && typeof anchor.scrollY === 'number') {
        restoreTestsScrollAfterResume(anchor.resumeToken);
        return;
    }
    const node = anchor.id ? document.getElementById(anchor.id) : null;
    const done = document.getElementById('done-list');
    const movedToDone = !anchor.inDone && node && done && done.contains(node);
    const movedSection = node && anchor.containerId && (node.closest('#tests-list, #done-list, #pending-release-list') || {}).id !== anchor.containerId;
    if (node && !movedToDone && !movedSection && typeof anchor.top === 'number') {
        const delta = node.getBoundingClientRect().top - anchor.top;
        if (Math.abs(delta) > 1) window.scrollBy(0, delta);
        return;
    }
    if (typeof anchor.scrollY === 'number') setPageScrollY(anchor.scrollY);
}
window.getPageScrollY = getPageScrollY;
window.setPageScrollY = setPageScrollY;
window.rememberTestsScrollForResume = rememberTestsScrollForResume;
window.restoreTestsScrollAfterResume = restoreTestsScrollAfterResume;
window.getTestsScrollResumeToken = getTestsScrollResumeToken;

function getOpenControlProofCatchups(test) {
    return (Array.isArray(test && test.control_proof_catchups) ? test.control_proof_catchups : [])
        .map(function(item) { return Number(item && item.missed_testing_day || 0); })
        .filter(function(day) { return day > 0; })
        .sort(function(a, b) { return a - b; });
}

function hasOpenControlProofCatchup(test) {
    return getOpenControlProofCatchups(test).length > 0;
}

function renderControlProofCatchupChip(test, testingDay) {
    const days = getOpenControlProofCatchups(test);
    if (!days.length) return '';
    const count = days.length;
    const isOfficialDay = typeof isMandatoryScreenshotDay === 'function' && isMandatoryScreenshotDay(Number(testingDay || 0),test);
    const labelKey = count === 1 ? 'catchupTesterChipOne' : 'catchupTesterChipMany';
    const label = window.t(labelKey, { count: count }, lang);
    return '<button type="button" class="meta-chip control-proof-catchup-chip' + (isOfficialDay ? ' is-disabled' : '') + '"' +
        ' onclick="event.stopPropagation(); openControlProofCatchupInfo(' + Number(test.id || 0) + ')">' +
        window.escapeHTML(label) + '</button>';
}

function isBufferOnlyCatchupSubmission(test, testingDay) {
    if(test && test.live_bridge)return Number(testingDay)>14;
    if (!test || String(test.app_status || '').toLowerCase() !== 'pending_completion') return false;
    var paidDays = Math.max(0, Number(test.paid_protection_days || test.purchased_protection_days || 0));
    return Number(testingDay || 0) > 14 + paidDays
        && Number(test.protection_bust_pool || 0) <= 0;
}

function getScreenshotBoostOffer(test, testingDay) {
    if (!test || test.is_external || test.is_kicked_soft || test.is_unlinked_soft) return null;
    var campaign = test.screenshot_boost_campaign;
    if (!campaign || campaign.enabled !== true) return null;
    var reward = Math.max(0, Number(campaign.reward_bust || 0));
    var pool = Math.max(0, Number(campaign.pool_remaining || 0));
    var day = Math.max(0, Number(testingDay || getResolvedTestingDay(test) || 0));
    if(test.live_bridge && (day>14 || (test.live_bridge.control_days||[]).includes(day)))return null;
    var run = Math.max(1, Number(test.run_iteration || 1));
    var protectionDays = Math.max(0, Number(test.paid_protection_days || test.purchased_protection_days || 0));
    if (!reward || pool < reward || !day) return null;
    if (Math.max(1, Number(campaign.run_iteration || 1)) !== run) return null;
    if (String(test.progress_status || 'active').toLowerCase() !== 'active') return null;
    if (day >= 15) {
        if (day > 14 + protectionDays) return null;
        if (campaign.reward_protection_days !== true) return null;
    }
    if (String(test.app_status || 'active').toLowerCase() === 'pending_completion'
        && isBufferOnlyCatchupSubmission(test, day)) return null;
    if (['completed', 'archived', 'blocked'].indexOf(String(test.app_status || '').toLowerCase()) !== -1) return null;
    if (isTestedToday(test)) return null;

    // A make-up control proof always owns the first eligible screenshot of the day.
    // The database also records a zero-value day claim, so a retry cannot bypass it.
    var catchups = Array.isArray(test.control_proof_catchups) ? test.control_proof_catchups : [];
    if ([1,4,7,10,14].indexOf(day) < 0 && catchups.some(function(item) { return Number(item && item.missed_testing_day || 0) > 0; })) return null;

    var isControlDay = typeof isMandatoryScreenshotDay === 'function' && isMandatoryScreenshotDay(day,test);
    // The first successful check-in always carries the mandatory first-launch
    // proof, even when it is overdue and therefore lands on day 2+. Treat it
    // exactly like a control-day report for screenshot reward eligibility.
    var isFirstMandatoryProof = Number(test.checkins_count || 0) <= 0
        && !String(test.last_check_date || '').trim();
    var isControlEquivalent = isControlDay || isFirstMandatoryProof;
    if (isControlEquivalent && campaign.reward_control_days !== true) return null;
    return {
        reward: reward,
        pool: pool,
        day: day,
        isControlDay: isControlEquivalent,
    };
}

function formatScreenshotBoostAmount(value) {
    var number = Number(value || 0);
    return Number.isInteger(number) ? String(number) : String(Math.round(number * 10) / 10);
}

function formatScreenshotBoostStickerAmount(value) {
    var number = Number(value || 0);
    if (!Number.isFinite(number)) number = 0;
    return (Math.round(number * 100) / 100).toFixed(2);
}

function getScreenshotBoostPaperclipContent(appId) {
    var test = (Array.isArray(myTests) ? myTests : []).find(function(item) {
        return Number(item && item.id || 0) === Number(appId || 0);
    });
    var offer = getScreenshotBoostOffer(test, test ? getResolvedTestingDay(test) : 0);
    // The button itself already draws the canonical paperclip with ::before.
    // Reward amount lives on a corner sticker so the clip stays centered.
    var html = '';
    if (offer) {
        html += '<span class="split-btn-options__boost" aria-hidden="true">+$' +
            window.escapeHTML(formatScreenshotBoostStickerAmount(offer.reward)) + '</span>';
    }
    if (hasOpenControlProofCatchup(test)) {
        var catchupCount = getOpenControlProofCatchups(test).length;
        html += '<span class="split-btn-options__catchup-cam" aria-hidden="true">' +
            (catchupCount > 0
                ? '<span class="split-btn-options__catchup-count">' + catchupCount + '</span>'
                : '') +
            '</span>';
    }
    return html;
}

function getScreenshotBoostConfirmStickerHtml(test, testingDay) {
    if (!test) return '';
    var day = testingDay || (typeof getResolvedTestingDay === 'function' ? getResolvedTestingDay(test) : 0);
    var offer = getScreenshotBoostOffer(test, day);
    if (!offer) return '';
    return '<span class="split-btn-options__boost checkin-confirm-btn__boost" aria-hidden="true">+$' +
        window.escapeHTML(formatScreenshotBoostStickerAmount(offer.reward)) + '</span>';
}

function syncScreenshotBoostConfirmButton(btn, appId) {
    if (!btn) return;
    var test = typeof getMyTestById === 'function' ? getMyTestById(appId) : null;
    if (!test && Array.isArray(myTests)) {
        test = myTests.find(function(item) { return Number(item && item.id) === Number(appId); });
    }
    if (!test) return;
    var testingDay = typeof window.getUserTestingDay === 'function'
        ? window.getUserTestingDay(test.start_date, test.testing_days)
        : (typeof getResolvedTestingDay === 'function' ? getResolvedTestingDay(test) : Number(test.testing_days || 0));
    var offer = typeof window.getScreenshotBoostOffer === 'function'
        ? window.getScreenshotBoostOffer(test, testingDay)
        : null;
    var isControlDay = (typeof isMandatoryScreenshotDay === 'function' && isMandatoryScreenshotDay(testingDay,test))
        || (Number(test.checkins_count || 0) <= 0 && !String(test.last_check_date || '').trim());
    var showSticker = !!(offer && (isControlDay || offer.isControlDay));

    btn.classList.toggle('has-screenshot-boost', showSticker);
    var existingSticker = btn.querySelector('.checkin-confirm-btn__boost');
    if (showSticker) {
        var stickerAmount = typeof formatScreenshotBoostStickerAmount === 'function'
            ? formatScreenshotBoostStickerAmount(offer.reward)
            : Number(offer.reward || 0).toFixed(2);
        if (existingSticker) {
            existingSticker.textContent = '+$' + stickerAmount;
        } else {
            var span = document.createElement('span');
            span.className = 'split-btn-options__boost checkin-confirm-btn__boost';
            span.setAttribute('aria-hidden', 'true');
            span.textContent = '+$' + stickerAmount;
            btn.appendChild(span);
        }
    } else if (existingSticker) {
        existingSticker.remove();
    }
}

function syncScreenshotBoostOfferUi(appId, options) {
    options = options || {};
    var test = (Array.isArray(myTests) ? myTests : []).find(function(item) {
        return Number(item && item.id || 0) === Number(appId || 0);
    });
    var offer = getScreenshotBoostOffer(test, test ? getResolvedTestingDay(test) : 0);
    var fillChooser = options.chooser !== false;
    var fillReport = options.report !== false;
    var targets = [];
    if (fillChooser) targets.push('checkin-options-screenshot-boost');
    if (fillReport) targets.push('report-screenshot-boost');
    else {
        var reportNode = document.getElementById('report-screenshot-boost');
        if (reportNode) {
            reportNode.hidden = true;
            reportNode.textContent = '';
        }
    }
    targets.forEach(function(id) {
        var node = document.getElementById(id);
        if (!node) return;
        node.hidden = !offer;
        if (!offer) {
            node.textContent = '';
            return;
        }
        var detailKey = offer.isControlDay
            ? 'screenshotBoostControlOfferDetail'
            : 'screenshotBoostOfferDetail';
        node.innerHTML = '<span class="screenshot-boost-offer__gift" aria-hidden="true">🎁</span>' +
            '<span class="screenshot-boost-offer__copy">' +
                '<span class="screenshot-boost-offer__title">' +
                    '<strong>+' + window.escapeHTML(formatScreenshotBoostAmount(offer.reward)) + ' $BUST</strong>' +
                    '<span class="screenshot-boost-offer__chip">' +
                        window.escapeHTML(window.t('screenshotBoostBonusChip', {}, lang) || (lang === 'en' ? 'Bonus' : 'Бонус')) +
                    '</span>' +
                '</span>' +
                '<span class="screenshot-boost-offer__detail">' + window.escapeHTML(window.t(detailKey, {}, lang)) + '</span>' +
            '</span>';
    });
    return offer;
}

var _screenshotBoostAdvertisedAppId = 0;

function markScreenshotBoostAdvertisedInChooser(appId, advertised) {
    _screenshotBoostAdvertisedAppId = advertised ? Number(appId || 0) : 0;
}

function wasScreenshotBoostAdvertisedInChooser(appId) {
    var id = Number(appId || 0);
    return id > 0 && Number(_screenshotBoostAdvertisedAppId || 0) === id;
}

function getCheckinDeveloperDisplayName(test, fallbackUsername) {
    var fullName = String((test && test.owner_full_name) || '').trim();
    var username = String(
        (test && (test.owner_username || test.external_owner_username)) ||
        fallbackUsername ||
        ''
    ).trim().replace(/^@+/, '');
    if (fullName) return fullName;
    if (username) return '@' + username;
    return window.t('unknownLabel', {}, lang) || '—';
}

function formatCheckinDeveloperSpeedLabel(hoursRaw) {
    var sla = typeof formatOwnerSlaDisplay === 'function'
        ? formatOwnerSlaDisplay(hoursRaw)
        : { hasValue: false, label: '—', hours: null };
    if (!sla.hasValue) return window.t('feedbackSlaChipDash', {}, lang) || '—';
    if (Number(sla.hours) >= 18 && Number(sla.hours) < 40) {
        return window.t('checkinDevSpeedUpToDay', {}, lang);
    }
    return sla.label;
}

function formatCheckinDeveloperAcceptedLabel(count, rate) {
    var n = Math.max(0, Number(count || 0) || 0);
    var pct = (rate == null || rate === '') ? NaN : Number(rate);
    if (Number.isFinite(pct)) {
        var pctLabel = (Math.abs(pct - Math.round(pct)) < 0.05)
            ? String(Math.round(pct))
            : String(pct).replace(/\.0$/, '');
        return window.t('checkinDevAcceptedValue', { count: n, pct: pctLabel }, lang);
    }
    return String(n);
}

function collapseCheckinDeveloperAccordion(prefix) {
    prefix = prefix || 'checkin-options-developer';
    var root = document.getElementById(prefix);
    var toggle = document.getElementById(prefix + '-toggle');
    if (root) root.classList.remove('is-open');
    if (toggle) toggle.setAttribute('aria-expanded', 'false');
}

function toggleCheckinDeveloperAccordion(event, prefix) {
    if (event) {
        event.preventDefault();
        event.stopPropagation();
    }
    prefix = prefix || 'checkin-options-developer';
    var root = document.getElementById(prefix);
    var toggle = document.getElementById(prefix + '-toggle');
    if (!root) return;
    var open = !root.classList.contains('is-open');
    root.classList.toggle('is-open', open);
    if (toggle) toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
}

function syncCheckinDeveloperAccordion(appId, fallbackUsername, prefix) {
    prefix = prefix || 'checkin-options-developer';
    var root = document.getElementById(prefix);
    var summary = document.getElementById(prefix + '-summary');
    var body = document.getElementById(prefix + '-body');
    var toggle = document.getElementById(prefix + '-toggle');
    collapseCheckinDeveloperAccordion(prefix);
    var test = typeof window.getMyTestById === 'function'
        ? window.getMyTestById(appId)
        : ((Array.isArray(myTests) ? myTests : []).find(function(item) {
            return Number(item && item.id || 0) === Number(appId || 0);
        }) || null);
    var name = getCheckinDeveloperDisplayName(test, fallbackUsername);
    if (summary) {
        summary.textContent = window.t('checkinDevAccordionSummary', { name: name }, lang);
    }
    if (toggle) {
        toggle.setAttribute('aria-label', window.t('checkinDevAccordionAria', {}, lang));
    }
    if (!body) return root;

    var hoursRaw = test && (test.owner_avg_handle_hours != null && test.owner_avg_handle_hours !== '')
        ? test.owner_avg_handle_hours
        : null;
    var pending = Math.max(0, Number(test && test.owner_pending_open || 0) || 0);
    var accepted = Math.max(0, Number(test && test.owner_accepted_total || 0) || 0);
    var rate = test && (test.owner_acceptance_rate_pct != null && test.owner_acceptance_rate_pct !== '')
        ? Number(test.owner_acceptance_rate_pct)
        : null;
    var hasHours = hoursRaw != null && hoursRaw !== '' && Number.isFinite(Number(hoursRaw));
    var isNew = !hasHours && pending <= 0 && accepted <= 0;

    if (isNew) {
        body.innerHTML = '<p class="checkin-dev-accordion__empty">' +
            window.escapeHTML(window.t('checkinDevEmpty', {}, lang)) +
            '</p>';
        attachDeveloperPeer(body, test);
        return root;
    }

    function row(labelKey, valueHtml) {
        return '<div class="checkin-dev-accordion__row">' +
            '<span>' + window.escapeHTML(window.t(labelKey, {}, lang)) + '</span>' +
            '<strong>' + valueHtml + '</strong>' +
            '</div>';
    }

    var infoIcon = (typeof window.getMaterialInfoIconSvg === 'function')
        ? window.getMaterialInfoIconSvg('checkin-dev-accordion__hint-icon')
        : '';
    body.innerHTML =
        row('checkinDevSpeedLabel', window.escapeHTML(formatCheckinDeveloperSpeedLabel(hoursRaw))) +
        row('checkinDevAcceptedLabel', window.escapeHTML(formatCheckinDeveloperAcceptedLabel(accepted, rate))) +
        row('checkinDevQueueLabel', window.escapeHTML(String(pending))) +
        '<p class="checkin-dev-accordion__hint">' +
            infoIcon +
            '<span>' + window.escapeHTML(window.t('checkinDevHint', {}, lang)) + '</span>' +
        '</p>';
    attachDeveloperPeer(body, test);
    return root;
}

function attachDeveloperPeer(body, test) {
    if (!body || !window.PeerReviews || !test) return;
    var slot = document.createElement('div');
    body.appendChild(slot);
    PeerReviews.mount(slot, {
        targetId: Number(test.owner_id || 0),
        progressId: Number(test.progress_id || 0)
    });
}

function syncCheckinCatchupNoteUi(appId) {
    var note = document.getElementById('checkin-options-catchup-note');
    var modal = document.getElementById('checkin-options-modal');
    var titleEl = document.getElementById('checkin-options-catchup-title');
    var textEl = document.getElementById('checkin-options-catchup-text');
    var test = (Array.isArray(myTests) ? myTests : []).find(function(item) {
        return Number(item && item.id || 0) === Number(appId || 0);
    });
    var days = getOpenControlProofCatchups(test);
    var visible = days.length > 0;
    if (note) note.hidden = !visible;
    if (modal) modal.classList.toggle('has-catchup-note', visible);
    if (!visible) return null;
    if (titleEl) {
        titleEl.textContent = days.length === 1
            ? window.t('checkinOptionsCatchupTitleOne', { day: days[0] }, lang)
            : window.t('checkinOptionsCatchupTitleMany', { days: days.join(', ') }, lang);
    }
    if (textEl) textEl.textContent = window.t('checkinOptionsCatchupText', {}, lang);
    return days;
}

window.getOpenControlProofCatchups = getOpenControlProofCatchups;
window.hasOpenControlProofCatchup = hasOpenControlProofCatchup;
window.getScreenshotBoostOffer = getScreenshotBoostOffer;
window.getScreenshotBoostPaperclipContent = getScreenshotBoostPaperclipContent;
window.syncScreenshotBoostOfferUi = syncScreenshotBoostOfferUi;
window.markScreenshotBoostAdvertisedInChooser = markScreenshotBoostAdvertisedInChooser;
window.wasScreenshotBoostAdvertisedInChooser = wasScreenshotBoostAdvertisedInChooser;
window.syncCheckinCatchupNoteUi = syncCheckinCatchupNoteUi;
window.syncCheckinDeveloperAccordion = syncCheckinDeveloperAccordion;
window.toggleCheckinDeveloperAccordion = toggleCheckinDeveloperAccordion;
window.collapseCheckinDeveloperAccordion = collapseCheckinDeveloperAccordion;
window.getScreenshotBoostConfirmStickerHtml = getScreenshotBoostConfirmStickerHtml;
window.syncScreenshotBoostConfirmButton = syncScreenshotBoostConfirmButton;

function removeControlProofCatchupInfoDialog() {
    const dialog = document.getElementById('pc-catchup-tester-dialog');
    if (dialog && dialog.parentNode) dialog.parentNode.removeChild(dialog);
}

window.closeControlProofCatchupInfo = function() {
    const dialog = document.getElementById('pc-catchup-tester-dialog');
    if (!dialog) return;
    dialog.classList.remove('active');
    window.setTimeout(removeControlProofCatchupInfoDialog, 220);
};

window.openControlProofCatchupInfo = function(appId) {
    const test = (Array.isArray(myTests) ? myTests : []).find(function(item) {
        return Number(item && item.id || 0) === Number(appId || 0);
    });
    if (!test) return;
    const days = getOpenControlProofCatchups(test);
    if (!days.length) return;
    const today = getResolvedTestingDay(test);
    const isOfficialDay = typeof isMandatoryScreenshotDay === 'function' && isMandatoryScreenshotDay(Number(today || 0),test);
    const bufferOnly = isBufferOnlyCatchupSubmission(test, today);
    const lead = days.length === 1
        ? window.t('catchupTesterLeadOne', { day: days[0] }, lang)
        : window.t('catchupTesterLeadMany', { days: days.join(', ') }, lang);
    const dayLabel = days.length === 1
        ? window.t('pcCatchupRequestDay', { day: days[0] }, lang)
        : window.t('pcCatchupRequestDay', { day: days.join(', ') }, lang);
    removeControlProofCatchupInfoDialog();
    const facts = [
        window.t('catchupTesterFactAnyDay', {}, lang),
        window.t('catchupTesterFactClose', {}, lang),
    ];
    if (!bufferOnly && !isOfficialDay) {
        facts.push(window.t('catchupTesterFactBothWays', {}, lang));
    }
    facts.push(window.t('catchupTesterFactPenalty', {}, lang));
    if (bufferOnly) facts.push(window.t('catchupTesterBufferNote', {}, lang));
    if (isOfficialDay) facts.push(window.t('catchupTesterOfficialNote', {}, lang));
    const actionsHtml = isOfficialDay
        ? '<div class="pc-catchup-request-sheet__actions pc-catchup-request-sheet__actions--single">' +
            '<button type="button" class="btn btn-primary" onclick="closeControlProofCatchupInfo()">' +
                window.escapeHTML(window.t('catchupTesterGotIt', {}, lang)) + '</button>' +
          '</div>'
        : '<div class="pc-catchup-request-sheet__actions pc-catchup-request-sheet__actions--choice">' +
            '<button type="button" class="btn btn-secondary" onclick="openControlProofCatchupApp(' + Number(appId || 0) + ')">' +
                window.escapeHTML(window.t('catchupTesterOpenApp', {}, lang)) + '</button>' +
            '<button type="button" class="btn btn-primary" onclick="openControlProofCatchupScreenshot(' + Number(appId || 0) + ')">' +
                window.escapeHTML(window.t('catchupTesterAttachScreenshot', {}, lang)) + '</button>' +
          '</div>';
    const html = '<div id="pc-catchup-tester-dialog" class="modal-overlay pc-catchup-request-modal" role="presentation" onclick="if (event.target === this) closeControlProofCatchupInfo()">' +
        '<section class="modal-content pc-catchup-request-sheet" role="dialog" aria-modal="true" aria-labelledby="pc-catchup-tester-title">' +
            '<div class="sheet-handle" aria-hidden="true"></div>' +
            '<div class="pc-catchup-request-sheet__head">' +
                '<div class="pc-catchup-request-sheet__icon" aria-hidden="true">📸</div>' +
                '<div><h3 id="pc-catchup-tester-title">' + window.escapeHTML(window.t('catchupTesterTitle', {}, lang)) + '</h3>' +
                '<p>' + window.escapeHTML(dayLabel) + '</p></div>' +
            '</div>' +
            '<p class="pc-catchup-request-sheet__lead">' + window.escapeHTML(lead) + '</p>' +
            '<ul class="pc-catchup-request-sheet__facts">' +
                facts.map(function(item) { return '<li>' + window.escapeHTML(item) + '</li>'; }).join('') +
            '</ul>' +
            actionsHtml +
        '</section>' +
    '</div>';
    document.body.insertAdjacentHTML('beforeend', html);
    const dialog = document.getElementById('pc-catchup-tester-dialog');
    window.requestAnimationFrame(function() {
        if (dialog) dialog.classList.add('active');
    });
};

window.openControlProofCatchupApp = function(appId) {
    const test = (Array.isArray(myTests) ? myTests : []).find(function(item) {
        return Number(item && item.id || 0) === Number(appId || 0);
    });
    if (!test) return;
    window.closeControlProofCatchupInfo();
    const packageName = String(test.package || test.package_name || '').trim();
    if (packageName && typeof window.startTimer === 'function') {
        // Buffer cards do not contain a check-in button. startTimer therefore
        // only opens Google Play there and does not create a daily task.
        window.startTimer(Number(appId), packageName, false, '');
    }
};

window.openControlProofCatchupScreenshot = function(appId) {
    const test = (Array.isArray(myTests) ? myTests : []).find(function(item) {
        return Number(item && item.id || 0) === Number(appId || 0);
    });
    if (!test) return;
    const testingDay = getResolvedTestingDay(test);
    if (typeof isMandatoryScreenshotDay === 'function' && isMandatoryScreenshotDay(Number(testingDay || 0),test)) {
        if (typeof showToast === 'function') showToast(window.t('catchupTesterOfficialNote', {}, lang));
        return;
    }
    window.closeControlProofCatchupInfo();
    if (typeof window.openCheckinProofUploadModal !== 'function') return;
    window.openCheckinProofUploadModal(Number(appId), {
        submissionMode: isBufferOnlyCatchupSubmission(test, testingDay) ? 'buffer_catchup' : 'standard',
        catchupRequested: true,
    });
};

var testsFilterMode = 'all';
try { testsFilterMode = localStorage.getItem('dth.tests.filter') || 'all'; } catch (error) {}
if (['all', 'today', 'offers', 'contracts', 'done'].indexOf(testsFilterMode) < 0) testsFilterMode = 'all';

window.paintLivePartnerBanners = function() {
    document.querySelectorAll('[data-partner-slot]').forEach(function(slot) {
        var html = window.LiveExchanges && typeof window.LiveExchanges.partnerBannerHtml === 'function'
            ? window.LiveExchanges.partnerBannerHtml(slot.dataset.partnerSlot)
            : '';
        if (slot.innerHTML !== html) slot.innerHTML = html;
    });
};

window.applyTestsFilters = function() {
    var mode = testsFilterMode;
    var tab = document.getElementById('tab-tests');
    if (tab) tab.dataset.testsFilter = mode;
    var bar = document.getElementById('tests-filter-bar');
    if (bar && typeof window.t === 'function') bar.setAttribute('aria-label', window.t('testsFilterLabel', {}, window.lang || (typeof lang !== 'undefined' ? lang : 'ru')));
    document.querySelectorAll('[data-tests-filter]').forEach(function(button) {
        var selected = button.dataset.testsFilter === mode;
        button.setAttribute('aria-pressed', selected ? 'true' : 'false');
    });
    var offers = document.querySelectorAll('#offers-carousel .offer-card, #bounty-apps-carousel .bounty-app-card, #live-incoming-carousel .lx-card').length;
    var queue = document.querySelectorAll('#install-queue-scroll > *').length;
    var ready = document.querySelectorAll('#install-queue-scroll > [data-queue-ready="1"]').length;
    var today = document.querySelectorAll('#tests-list > .card').length;
    var guests = document.querySelectorAll('#external-tests-list .card').length;
    var buffer = document.querySelectorAll('#pending-release-list > .card').length;
    var done = document.querySelectorAll('#done-list > .card').length;
    var contracts = document.querySelectorAll('#tests-list > .card[data-contract="1"], #install-queue-scroll > [data-contract="1"], #live-contracts-slot .ct-test').length;
    var counts = {
        all: offers + queue + today + guests + buffer + done,
        today: ready + today,
        offers: offers + queue,
        contracts: contracts,
        done: done + buffer
    };
    Object.keys(counts).forEach(function(key) {
        var node = document.querySelector('[data-tests-count="' + key + '"]');
        if (node) node.textContent = String(counts[key]);
    });
    var queueCount = document.getElementById('install-queue-count');
    if (queueCount) queueCount.textContent = String(queue);
    var todayCount = document.getElementById('tests-today-count');
    if (todayCount) todayCount.textContent = String(today);
    function show(el, visible) { if (el) el.classList.toggle('is-filter-hidden', !visible); }
    var queueContract = document.querySelectorAll('#install-queue-scroll > [data-contract="1"]').length;
    var queueVisible = mode === 'today' ? ready > 0 : mode === 'contracts' ? queueContract > 0 : queue > 0;
    var history = document.getElementById('live-exchanges-slot');
    var contractSlot = document.getElementById('live-contracts-slot');
    show(document.getElementById('incoming-offers-container'), (mode === 'all' || mode === 'offers') && offers > 0);
    show(document.getElementById('tests-queue-section'), (mode === 'all' || mode === 'offers' || mode === 'today' || mode === 'contracts') && queueVisible);
    var todayCards = !!document.querySelector('#tests-list > .card');
    var todayEmpty = !!document.querySelector('#tests-list > .empty-state');
    show(document.getElementById('tests-today-wrap'), mode === 'all' || (mode === 'today' && (todayCards || todayEmpty)) || (mode === 'contracts' && !!document.querySelector('#tests-list > .card[data-contract="1"]')));
    show(history, mode === 'all' && !!(history && history.childElementCount));
    show(contractSlot, (mode === 'all' || mode === 'contracts') && !!(contractSlot && contractSlot.childElementCount));
    show(document.getElementById('external-tests-section'), mode === 'all' && guests > 0);
    show(document.getElementById('pending-release-section'), (mode === 'all' || mode === 'done') && buffer > 0);
    show(document.getElementById('done-section'), (mode === 'all' || mode === 'done') && done > 0);
    var empty = document.getElementById('tests-filter-empty');
    var nothing = (mode === 'today' && counts.today === 0) || (mode === 'offers' && counts.offers === 0) || (mode === 'contracts' && counts.contracts === 0) || (mode === 'done' && counts.done === 0);
    if (!empty && tab) {
        empty = document.createElement('p');
        empty.id = 'tests-filter-empty';
        empty.className = 'tests-filter-empty';
        var anchor = document.getElementById('tests-today-wrap');
        if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(empty, anchor);
    }
    if (empty) {
        empty.textContent = typeof window.t === 'function' ? window.t('testsFilterEmpty', {}, window.lang || (typeof lang !== 'undefined' ? lang : 'ru')) : '';
        empty.hidden = !nothing;
    }
};

document.addEventListener('click', function(event) {
    var button = event.target.closest && event.target.closest('[data-tests-filter]');
    if (!button || !document.getElementById('tab-tests')) return;
    testsFilterMode = button.dataset.testsFilter || 'all';
    try { localStorage.setItem('dth.tests.filter', testsFilterMode); } catch (error) {}
    window.applyTestsFilters();
});
document.addEventListener('DOMContentLoaded', function() {
    if (typeof window.applyTestsFilters === 'function') window.applyTestsFilters();
});

function renderTests(force) {
    if (window.LiveExchanges) window.LiveExchanges.mount();
    if (!force && !isTabVisible('tests')) return;
    const viewportAnchor = captureTestsViewportAnchor();
    syncExternalContinueModeState();
    if (typeof window.updateOwnerAccessIssueBanner === 'function') {
        window.updateOwnerAccessIssueBanner();
    }
    const activeList = document.getElementById('tests-list');
    const doneList = document.getElementById('done-list');
    const pendingSection = document.getElementById('pending-release-section');
    const pendingList = document.getElementById('pending-release-list');
    const pendingCountNode = document.getElementById('pending-release-count');
    const pendingScrollWrap = document.getElementById('pending-release-scroll-wrap');
    activeList.innerHTML = '';
    doneList.innerHTML = '';
    if (pendingList) pendingList.innerHTML = '';

    const activeFrag = document.createDocumentFragment();
    const doneFrag = document.createDocumentFragment();
    const pendingFrag = document.createDocumentFragment();

    let activeCount = 0;
    let doneCount = 0;
    let pendingCount = 0;
    let pendingGrantCount = 0;
    let pendingActionCount = 0;
    const externalGuestTestsCount = renderExternalGuestTestsSection();

    myTests.forEach((test) => {
        if (window.LiveExchanges && window.LiveExchanges.waitingFor(test.id || test.app_id)) return;
        const isExternal = !!test.is_external;
        const hasGuestOrigin = hasGuestLinkRelationship(test);
        const showGuestOriginChip = shouldShowGuestOriginChip(test);
        const isPendingCompletion = !!test.is_pending_completion;
        
        const extraPaid = Number(test.paid_protection_days || test.purchased_protection_days || 0);
        const userTestingDay = getResolvedTestingDay(test);
        // Soft-kick cards need an explicit archive action — keep them visible even
        // when the linked project is no longer in an "active buffer" state.
        // Day>=15 alone must NOT park kicked leftovers from a previous cycle here.
        const isInSafetyBuffer = (test.is_kicked_soft || test.is_unlinked_soft || test.is_soft_tail)
            ? true
            : (isPendingCompletion || (userTestingDay >= 15 && userTestingDay > 14 + extraPaid));
        
        const isPendingForTester = isInSafetyBuffer;
        const isArchivedOrCompleted = !isExternal && String(test.app_status || 'active').toLowerCase() !== 'active' && !isInSafetyBuffer;
        // Skip archived cards with no actionable state (no grant, no early finish bonus).
        // This prevents cards from hanging in My Tests when neither reward applies.
        const isArchivedWithNoAction = isArchivedOrCompleted
            && !test.is_kicked_soft
            && !test.is_unlinked_soft
            && !test.is_soft_tail
            && !test.isReadyToClaim
            && !test.isGrantAvailableTomorrow
            && !test.isEarlyFinish;
        if (isArchivedWithNoAction) return;
        if (isExternal && shouldKeepExternalTestInVoluntarySection(test)) return;

        const card = document.createElement('div');
        
        // Determine if test should go to active or done list:
        // - If isReadyToClaim or isGrantAvailableTomorrow: keep in active list
        // - Else if status='done' AND day < 14: go to done list
        // - Else if status='done' AND day >= 14 without claim states: go to done list
        // - If isReadyToClaim: keep in active list
        // - If isGrantAvailableTomorrow: move to done list (grant pending)
        // - Else if status='done': go to done list
        // - Else: go to active list
        const shouldShowInPendingList = isInSafetyBuffer;
        const isSoftTailCard = !!(test.is_kicked_soft || test.is_unlinked_soft || test.is_soft_tail);
        const shouldShowInActiveList = !shouldShowInPendingList && (
            isSoftTailCard
            || test.isReadyToClaim
            || test.isEarlyFinish
            || (test.status !== 'done' && !test.isGrantAvailableTomorrow && !isArchivedOrCompleted)
        );
        const shouldShowInDoneList = !shouldShowInPendingList && !isSoftTailCard && !test.isEarlyFinish && (
            test.isGrantAvailableTomorrow
            || (test.status === 'done' && !test.isReadyToClaim)
            || isArchivedOrCompleted
        );
        
        if (shouldShowInPendingList) {
            card.className = 'card card-pending-release pending-release-carousel-card horizontal-card';
        } else {
            card.className = shouldShowInDoneList ? 'card card-done done-today-card' : 'card';
            if (isExternal) {
                card.className += ' card-external-tracking';
            }
            if (isPendingForTester) {
                card.className += ' card-pending-release';
            }
            if (isTestFeedbackCheckinPending(test.id) && shouldShowInActiveList) {
                card.className += ' card-feedback-pending';
            }
        }
        const isScreenshotProofUploadPending = !!(
            typeof window.isScreenshotProofUploadPending === 'function'
            && window.isScreenshotProofUploadPending(test.id)
        ) && shouldShowInActiveList;
        if (isScreenshotProofUploadPending) {
            card.className += ' card-screenshot-proof-upload-pending';
        }
        card.id = `test-card-${test.id}`;
        const safePackage = escapeInlineJsString(test.package || test.external_package_name || '');
        const safeOwnerUsername = escapeInlineJsString(test.owner_username || '');
        const safeName = window.escapeHTML(test.name || test.package || window.t('unknownLabel', {}, lang));
        const safeOwnerSubtitle = window.escapeHTML(buildTestOwnerSubtitle(test));
        const langBadge = (test.target_lang && test.target_lang !== 'ALL') ? getLangBadge(test.target_lang) : '';
        const shouldShowIssueOnCard = test.status === 'new' && !!test.has_clicked_store;
        const issueBtnDisplay = shouldShowIssueOnCard ? 'block' : 'none';
        const isIssueBlocked = !!test.issue_reported_at && !test.issue_fixed_at;
        const issueToggleText = '🚨 ' + window.t('accessProblemToggle', {}, lang);
        const freezeBtnText = isIssueBlocked
            ? getIssueAwaitingFixLabel(test)
            : window.t('accessProblemFreezeBtn', {}, lang);
        const recheckGroupText = window.t('accessProblemRecheckGroupBtn', {}, lang);
        const groupUrlForIssue = String(test.google_group_url || window.DEFAULT_GOOGLE_GROUP_URL || '');
        const isCustomGroupForIssue = String(test.test_mode || '') !== 'email_list'
            && typeof isDefaultGoogleGroupUrl === 'function'
            && !isDefaultGoogleGroupUrl(groupUrlForIssue);
        const waitRemainingMs = isCustomGroupForIssue && typeof getCustomGroupAccessWaitRemainingMs === 'function'
            ? getCustomGroupAccessWaitRemainingMs(test.id)
            : 0;
        const waitClockText = typeof formatCustomGroupAccessWaitClock === 'function'
            ? formatCustomGroupAccessWaitClock(waitRemainingMs || (15 * 60 * 1000))
            : '15:00';
        const accessWait = typeof getIssueAccessWaitState === 'function'
            ? getIssueAccessWaitState(test.id)
            : {
                remainingMs: isCustomGroupForIssue ? waitRemainingMs : 0,
                reason: isCustomGroupForIssue && waitRemainingMs > 0 ? 'group' : '',
                timeLabel: waitClockText
            };
        const showAccessWait = accessWait.remainingMs > 0 && (accessWait.reason === 'group' || accessWait.reason === 'project');
        const accessWaitTitle = window.t(accessWait.reason === 'project' ? 'reportIssueVerificationTitle' : 'accessProblemWaitTitle', {}, lang);
        const accessWaitText = window.t(accessWait.reason === 'project' ? 'reportIssueVerificationTimer' : 'accessProblemWaitText', {}, lang);
        const waitHintHtml = (isCustomGroupForIssue || accessWait.reason === 'project')
            ? `<div class="access-problem-wait" data-custom-group-wait="${test.id}"${showAccessWait ? '' : ' hidden'}>`
                + `<div class="access-problem-wait__clock" data-custom-group-wait-clock="${test.id}">${window.escapeHTML(accessWait.timeLabel || waitClockText)}</div>`
                + `<div class="access-problem-wait__copy">`
                + `<strong>${window.escapeHTML(accessWaitTitle)}</strong>`
                + `<span>${window.escapeHTML(accessWaitText)}</span>`
                + `</div></div>`
            : '';
        const isAccessAccordionOpen = typeof isAccessProblemAccordionOpen === 'function'
            && isAccessProblemAccordionOpen(test.id);
        const accessAccordionExpanded = isAccessAccordionOpen ? 'true' : 'false';
        const accessAccordionOpenClass = isAccessAccordionOpen ? ' is-open' : '';
        const issueCountdownText = isIssueBlocked
            ? getIssueRemovalCountdownText(test.issue_reported_at)
            : '';
        const showInlineIssueWait = !!issueCountdownText && !isAccessAccordionOpen;
        const inlineIssueWaitHtml = isIssueBlocked
            ? `<span class="access-problem-toggle__inline-wait" data-access-issue-wait-toggle="${test.id}"${showInlineIssueWait ? '' : ' hidden'}>`
                + `• <span class="access-problem-toggle__inline-wait-clock" data-access-issue-wait-toggle-clock="${test.id}">${window.escapeHTML(issueCountdownText)}</span>`
                + `</span>`
            : '';
        const showInlineWait = isCustomGroupForIssue && waitRemainingMs > 0 && !isAccessAccordionOpen && !isIssueBlocked;
        const inlineWaitHtml = isCustomGroupForIssue
            ? `<span class="access-problem-toggle__inline-wait" data-custom-group-wait-toggle="${test.id}"${showInlineWait ? '' : ' hidden'}>`
                + `• <span class="access-problem-toggle__inline-wait-clock" data-custom-group-wait-toggle-clock="${test.id}">${waitClockText}</span>`
                + `</span>`
            : '';
        const issueBtnHtml = `
            <div id="access-problem-wrap-${test.id}" class="access-problem-wrap" style="display:${issueBtnDisplay};">
                <button type="button" id="access-problem-toggle-${test.id}" class="access-problem-toggle${accessAccordionOpenClass}" onclick="event.stopPropagation(); toggleAccessProblemAccordion(${test.id})" aria-expanded="${accessAccordionExpanded}">
                    <span class="access-problem-toggle__label">${window.escapeHTML(issueToggleText)}</span>${inlineIssueWaitHtml}${inlineWaitHtml}
                </button>
                <div id="access-problem-panel-${test.id}" class="access-problem-panel${accessAccordionOpenClass}" aria-hidden="${isAccessAccordionOpen ? 'false' : 'true'}">
                    <img class="access-problem-panel__image" src="./images/SomethingWentWrong.jpg" alt="">
                    <div class="access-problem-panel__body">
                        <div class="access-problem-panel__title">${window.escapeHTML(window.t('accessProblemTitle', {}, lang))}</div>
                        <div class="access-problem-panel__hint">${window.escapeHTML(window.t('accessProblemHint', {}, lang))}</div>
                        <div class="apstep-flow">
                            <div class="apstep">
                                <button type="button" class="apstep__row apstep__row--group" onclick="event.stopPropagation(); openAccessProblemGroupLink(${test.id})">
                                    <span class="apstep__num">1</span>
                                    <span class="apstep__glyph" aria-hidden="true">${accessProblemMaterialIcon('groups')}</span>
                                    <span class="apstep__label">${window.escapeHTML(recheckGroupText)}</span>
                                </button>
                            </div>
                            ${waitHintHtml}
                            <div class="apstep">
                                <button type="button" id="access-problem-freeze-${test.id}" class="apstep__row apstep__row--freeze" onclick="event.stopPropagation(); openIssueReportModal(${test.id})" ${isIssueBlocked ? 'disabled' : ''}>
                                    <span class="apstep__num">2</span>
                                    <span class="apstep__glyph" aria-hidden="true">${accessProblemMaterialIcon('ac_unit')}</span>
                                    <span class="apstep__label">${window.escapeHTML(freezeBtnText)}</span>
                                </button>
                            </div>
                        </div>
                        ${String(test.app_type || '') === 'paid' ? `<div class="apstep-aside"><button type="button" class="apstep__row apstep__row--paid" onclick="event.stopPropagation(); openIssueReportModal(${test.id}, 'paid_license_misconfigured')" ${isIssueBlocked ? 'disabled' : ''}><span class="apstep__glyph" aria-hidden="true">⚠️</span><span class="apstep__label">${window.escapeHTML(window.t('paidSetupReport', {}, lang))}</span></button></div>` : ''}
                    </div>
                </div>
            </div>
        `;
        const pendingReleaseButtonHtml = `
            <button type="button" class="btn btn-secondary pending-release-chip" style="width: 100%; margin-bottom: 12px;" onclick="showPendingReleaseInfo()">
                ${window.escapeHTML(window.t('pendingReleaseChip', {}, lang))}
            </button>
        `;

        // === ACTION BUTTONS LOGIC ===
        let actionsHtml = '';
        const isFeedbackCheckinPending = typeof isTestFeedbackCheckinPending === 'function' && isTestFeedbackCheckinPending(test.id);
        const feedbackPendingBtnLabel = (typeof getFeedbackCheckinPendingLabel === 'function' ? getFeedbackCheckinPendingLabel() : window.t('feedbackCheckinPendingBtn', {}, lang));
        const feedbackPendingBtnInner = (typeof getFeedbackCheckinPendingLabelHtml === 'function')
            ? getFeedbackCheckinPendingLabelHtml()
            : window.escapeHTML(feedbackPendingBtnLabel);
        const feedbackPendingBtnStyle = 'background-color: rgba(142, 142, 147, 0.2); color: var(--hint-color); cursor: not-allowed;';
        const feedbackPendingHintHtml = (isFeedbackCheckinPending
            && typeof isFeedbackPendingHintVisible === 'function'
            && isFeedbackPendingHintVisible(test.id))
            ? `<div class="feedback-pending-hint">${window.escapeHTML(window.t('feedbackCheckinPendingHint', {}, lang))}</div>`
            : '';

        if (test.is_kicked_soft || test.is_unlinked_soft || test.is_soft_tail) {
            const leaveReasonRaw = String(test.leave_reason || '').trim();
            const isUnlinkedSoft = !!(test.is_unlinked_soft || String(test.progress_status || '').toLowerCase() === 'canceled_neutral');
            const isSafeBreakKick = !isUnlinkedSoft && /safe_break_kick/i.test(leaveReasonRaw);
            const isDisputedKick = !isUnlinkedSoft && !isSafeBreakKick && /disputed_active_kick/i.test(leaveReasonRaw);
            const isJustifiedKick = !isUnlinkedSoft && !isSafeBreakKick && /justified_inactive_kick/i.test(leaveReasonRaw);
            let reasonDisplay = formatKickLeaveReason(leaveReasonRaw, lang);
            if (!reasonDisplay && leaveReasonRaw && !isUnlinkedSoft) {
                reasonDisplay = leaveReasonRaw;
            }
            const bannerTitle = isUnlinkedSoft
                ? window.t('unlinkedSoftBannerTitle', {}, lang)
                : window.t('kickedSoftBannerTitle', {}, lang);
            const bannerDesc = isUnlinkedSoft
                ? window.t('unlinkedSoftBannerDesc', {}, lang)
                : window.t('kickedSoftBannerDesc', {}, lang);
            const penaltyHtml = isUnlinkedSoft
                ? ''
                : (isSafeBreakKick
                    ? `<div class="kicked-soft-penalty is-safe" onclick="showKickPenaltyDetailsModal(${Number(test.id)}, 'tester')" role="button" tabindex="0" title="Нажмите для анализа метрик">
                        <span class="kicked-soft-penalty-icon">🛡</span>
                        <span>${window.escapeHTML(window.t('kickedSoftPenaltySafeBreak', {}, lang) || 'Безопасное окно • Без списаний')}</span>
                        <span class="kicked-soft-penalty-info">ℹ</span>
                      </div>`
                    : (isDisputedKick
                        ? `<div class="kicked-soft-penalty is-disputed" onclick="showKickPenaltyDetailsModal(${Number(test.id)}, 'tester')" role="button" tabindex="0" title="Нажмите для анализа метрик">
                            <span class="kicked-soft-penalty-icon">⚖️</span>
                            <span>${window.escapeHTML(window.t('kickedSoftPenaltyDisputed', {}, lang))}</span>
                            <span class="kicked-soft-penalty-info">ℹ</span>
                          </div>`
                        : (isJustifiedKick
                            ? `<div class="kicked-soft-penalty is-justified" onclick="showKickPenaltyDetailsModal(${Number(test.id)}, 'tester')" role="button" tabindex="0" title="Нажмите для анализа метрик">
                                <span class="kicked-soft-penalty-icon">📋</span>
                                <span>${window.escapeHTML(window.t('kickedSoftPenaltyNone', {}, lang))}</span>
                                <span class="kicked-soft-penalty-info">ℹ</span>
                              </div>`
                            : '')));
            const reasonHtml = (!isUnlinkedSoft && reasonDisplay)
                ? `<div class="kicked-soft-reason">${window.escapeHTML(window.t('kickedSoftReasonLabel', { reason: reasonDisplay }, lang))}</div>`
                : '';
            actionsHtml = `
                <div class="kicked-soft-banner">
                    <div class="kicked-soft-title">${window.escapeHTML(bannerTitle)}</div>
                    <div class="kicked-soft-desc">${window.escapeHTML(bannerDesc)}</div>
                    ${reasonHtml}
                    ${penaltyHtml}
                </div>
                <div class="kicked-soft-actions">
                    <button type="button" class="btn btn-kicked-uninstall" onclick="openKickedTestPlayStore(${Number(test.id)})">
                        ${window.escapeHTML(window.t('kickedSoftUninstallBtn', {}, lang))}
                    </button>
                    <button type="button" class="btn btn-kicked-archive" onclick="dismissKickedTestCard(${Number(test.id)}, ${Number(test.progress_id || 0)})">
                        ${window.escapeHTML(window.t('kickedSoftArchiveBtn', {}, lang))}
                    </button>
                </div>
            `;
        } else if (isExternal) {
            var isContinuedExternal = isExternalContinueModeEnabled(test);
            if (isContinuedExternal) {
                actionsHtml = renderExternalContinuedActions(test, safePackage, safeOwnerUsername);
            } else {
                var externalTestingDay = getExternalCurrentTestingDay(test);
                var isExternalScreenshotOnlyDay = isScreenshotOnlyControlDay(externalTestingDay);
                var externalConfirmLabel = isExternalScreenshotOnlyDay
                    ? window.t('screenshotBtn', {}, lang)
                    : window.t('completeControlDayBtn', {}, lang);
                var externalWarningText = '';
                actionsHtml = `
                    <div style="display: flex; flex-direction: column; gap: 8px;">
                        <button class="btn btn-secondary" style="width: 100%; background-color: var(--secondary-bg-color); color: var(--text-color); border: 1px solid rgba(142, 142, 147, 0.2);" onclick="startTimer(${test.id}, '${safePackage}', true, '${safeOwnerUsername}', 10)">
                            ${t.openBtn}
                        </button>
                        <button id="btn-confirm-${test.id}" class="btn" style="width: 100%; background-color: rgba(142, 142, 147, 0.2); color: var(--hint-color); cursor: not-allowed;" disabled>
                            ${isIssueBlocked ? getIssueAwaitingFixLabel(test) : window.escapeHTML(externalConfirmLabel)}
                        </button>
                        ${externalWarningText ? `<div style="color: #c98f8a; font-size: 12px; text-align: center; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                            ${window.escapeHTML(externalWarningText)}
                        </div>` : ''}
                    </div>
                `;
            }
        }
        // State A: grant available now (Day >= 15)
        else if (test.isReadyToClaim) {
            const secondaryActions = isPendingForTester ? pendingReleaseButtonHtml : '';
            
            const grantSkipsCount = String(test.daily_timeline || '')
                ? Math.max(0, (String(test.daily_timeline || '').substring(0, 14).match(/[03]/g) || []).length)
                : Math.max(0, Number(test.skips_count || 0));
            const grantMissedClass = grantSkipsCount > 3 ? ' btn-missed-grant' : '';
            const grantBusy = _pendingActions.has('claim_grant_' + Number(test.progress_id));
            actionsHtml = `
                <button id="btn-claim-${test.id}" class="btn btn-claim-grant${grantMissedClass}${grantBusy ? ' is-processing' : ''}" style="width: 100%; margin-bottom: ${secondaryActions ? 12 : 0}px; font-size: 16px; font-weight: 600; padding: 14px 16px; gap: 8px;" ${grantBusy ? 'disabled aria-busy="true"' : ''} onclick="handleClaimGrantClick(${test.progress_id}, ${test.id})">
                    ${grantBusy ? '<span class="btn-spinner" aria-hidden="true"></span>' + window.t('claimGrantProcessing') : '🎁 ' + window.t('claimGrantBtn')} ${!grantBusy && window.ReviewCredits ? ReviewCredits.grant(test) : ''}
                </button>
                ${secondaryActions ? `<div class="action-row" style="gap: 8px;">${secondaryActions}</div>` : ''}
            `;
        } else if (isPendingForTester) {
            actionsHtml = pendingReleaseButtonHtml;
        } else if (test.isGrantAvailableTomorrow) {
            actionsHtml = `
                <button id="btn-claim-${test.id}" class="btn btn-claim-grant btn-grant-tomorrow" style="width: 100%; margin-bottom: 12px; font-size: 16px; padding: 14px 16px; gap: 8px;" onclick="handleGrantTomorrowClick(event, ${test.id})">
                    ${window.t('claimGrantTomorrowBtn', {}, lang)}
                </button>
            `;
        // State C: archived app — Early Finish Bonus card
        // Only shown if tester qualifies (>= 3 days AND <= 3 skips).
        // Non-qualifying testers get no card at all (same as fully completed projects).
        } else if (test.isEarlyFinish) {
            const efDays = Number(test.testing_days || 0);
            const efSkips = Number(test.skips_count || 0);
            const actualCheckins = typeof countEarlyFinishCheckins === 'function'
                ? countEarlyFinishCheckins(test)
                : Math.max(0, Number(test.checkins_count || 0));
            const qualifies = typeof qualifiesEarlyFinishGrant === 'function'
                ? qualifiesEarlyFinishGrant(test, efDays, efSkips)
                : (actualCheckins >= 3 && efSkips <= 3);

            if (!qualifies) {
                // Тестер не квалифицируется — карточка не отображается совсем
                actionsHtml = '';
            } else {
                const efMetaLabel = lang === 'ru'
                    ? `Дней: ${efDays} • Пропусков: ${efSkips}`
                    : `Days: ${efDays} • Skips: ${efSkips}`;
                const rawReliability = test.owner_reliability_index !== undefined && test.owner_reliability_index !== null ? Number(test.owner_reliability_index) : 100;
                const devReliability = Math.round(rawReliability) + '%';
                let devReliabilityColor = '#34c759'; // green
                if (rawReliability < 70) {
                    devReliabilityColor = '#ff3b30'; // red
                } else if (rawReliability < 85) {
                    devReliabilityColor = '#ff9500'; // orange
                }

                actionsHtml = `
                    <div class="early-finish-banner">
                        <div class="early-finish-header-row">
                            <div class="early-finish-title-block">
                                <span class="early-finish-icon" aria-hidden="true">🏁</span>
                                <span class="early-finish-title">${window.escapeHTML(window.t('earlyFinishCardTitle', {}, lang))}</span>
                            </div>
                            <div class="early-finish-reliability" title="${window.escapeHTML(window.t('earlyFinishReliabilityLabel', {}, lang))}">
                                <span class="early-finish-reliability__label">${window.escapeHTML(window.t('earlyFinishReliabilityLabel', {}, lang))}</span>
                                <span class="early-finish-reliability__value" style="color: ${devReliabilityColor};">${devReliability}</span>
                            </div>
                        </div>
                        <div class="early-finish-desc">
                            ${window.t('earlyFinishCardDesc', {}, lang)}
                        </div>
                        <div class="early-finish-actions">
                            <button id="btn-early-finish-${test.id}" class="btn btn-early-finish" onclick="claimEarlyFinishBonus(${test.progress_id}, ${test.id})">
                                ${window.escapeHTML(window.t('earlyFinishClaimBtn', {}, lang))}
                            </button>
                            <div class="early-finish-meta">${window.escapeHTML(efMetaLabel)}</div>
                        </div>
                    </div>
                `;
            }
        }
        // State B: status = 'new' OR Day 1 active test without ready to claim
        else if (test.status === 'new' || (userTestingDay === 1 && !isArchivedOrCompleted && test.status !== 'done')) {
            const hintHtml = renderCheckinRewardHint(test, 1, lang);
            actionsHtml = `
                ${renderFirstDaySteps(test, safePackage, safeOwnerUsername)}
                ${isFeedbackCheckinPending ? feedbackPendingHintHtml : ''}
                ${issueBtnHtml}
                ${hintHtml}
            `;
        } else if (test.status === 'daily' || test.status === 'opened') {
            const testingDay = userTestingDay || 999;
            if(test.live_bridge && window.LiveCampaigns && !isIssueBlocked && !isFeedbackCheckinPending && !window.LiveCampaigns.isControl(test,testingDay)){
                const liveHintHtml = renderCheckinRewardHint(test, testingDay, lang);
                actionsHtml=window.LiveCampaigns.normalActions(test,testingDay)+window.LiveCampaigns.reports(test)+liveHintHtml;
            } else if (testingDay >= 15) {
                const hintHtml = renderCheckinRewardHint(test, testingDay, lang);
                const extensionBoostOffer = getScreenshotBoostOffer(test, testingDay);
                // Do NOT show the karma-only hint when pool is empty — it promises a "Protection Bonus" that doesn't exist

                const extensionConfirmHtml = `
                    <div class="action-row extension-checkin-row${extensionBoostOffer ? ' extension-boost-confirm-row' : ''}">
                        <button type="button" class="btn btn-secondary checkin-open-btn extension-open-btn" onclick="openProtectionBoostApp(${test.id}, '${safePackage}')" aria-label="${window.escapeHTML(window.t('openBtn', {}, lang))}">
                            <span class="extension-open-btn__icon" aria-hidden="true"></span>
                        </button>
                        <div class="split-btn-group${isFeedbackCheckinPending ? ' is-feedback-pending' : ''}" style="width: 100%; flex: 1;">
                            <button id="btn-confirm-${test.id}" class="btn ${isFeedbackCheckinPending ? '' : 'btn-success split-btn-main'}" style="${isFeedbackCheckinPending ? 'flex: 1; width: 100%; ' + feedbackPendingBtnStyle : ''}" ${isFeedbackCheckinPending ? 'disabled data-feedback-pending="1"' : `onclick="confirmStart(${test.id})"`}>
                                ${isFeedbackCheckinPending ? feedbackPendingBtnInner : window.escapeHTML(window.t('appInstalledBtnLabel', {}, lang) || 'App Installed')}
                            </button>
                            ${isFeedbackCheckinPending ? '' : `<button class="btn btn-success split-btn-options${extensionBoostOffer ? ' has-screenshot-boost' : ''}${hasOpenControlProofCatchup(test) ? ' has-catchup-proof' : ''}" onclick="openCheckinOptionsModal(${test.id}, '${safeOwnerUsername}')" title="${window.escapeHTML(window.t('checkinOptionsTitle', {}, lang) + (hasOpenControlProofCatchup(test) ? ' · ' + window.t('checkinOptionsCatchupAria', {}, lang) : ''))}">
                                ${getScreenshotBoostPaperclipContent(test.id)}
                            </button>`}
                        </div>
                    </div>`;
                actionsHtml = `
                    ${extensionConfirmHtml}
                    ${isFeedbackCheckinPending ? feedbackPendingHintHtml : ''}
                    ${hintHtml}
                `;
            } else {
                const isScreenshotDay = isMandatoryScreenshotDay(testingDay,test);
                const isScreenshotOnlyDay = isScreenshotOnlyControlDay(testingDay);
                const screenshotBtnText = isScreenshotOnlyDay
                    ? window.t('screenshotBtn', {}, lang)
                    : window.t('completeControlDayBtn', {}, lang);
                const screenshotWarningText = '';

                if (isScreenshotDay) {
                    const confirmLabel = isFeedbackCheckinPending
                        ? feedbackPendingBtnInner
                        : window.escapeHTML(isIssueBlocked ? getIssueAwaitingFixLabel(test) : screenshotBtnText);
                    actionsHtml = `
                        <div class="checkin-actions checkin-actions--stacked">
                            <button class="btn btn-secondary checkin-open-btn" style="width: 100%;" onclick="startTimer(${test.id}, '${safePackage}', true, '${safeOwnerUsername}')">
                                ${t.openBtn}
                            </button>
                            <button id="btn-confirm-${test.id}" class="btn checkin-confirm-btn" style="width: 100%; ${feedbackPendingBtnStyle}" disabled ${isFeedbackCheckinPending ? 'data-feedback-pending="1"' : ''}>
                                ${confirmLabel}
                            </button>
                            ${screenshotWarningText ? `<div style="color: #c98f8a; font-size: 12px; text-align: center; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                ${window.escapeHTML(screenshotWarningText)}
                            </div>` : ''}
                            ${isFeedbackCheckinPending ? feedbackPendingHintHtml : ''}
                        </div>
                    `;
                } else if (isFeedbackCheckinPending) {
                    actionsHtml = `
                        <div class="action-row">
                            <button class="btn btn-secondary checkin-open-btn" style="flex: 1;" onclick="startTimer(${test.id}, '${safePackage}', false, '${safeOwnerUsername}')">
                                ${t.openBtn}
                            </button>
                            <button id="btn-confirm-${test.id}" class="btn checkin-confirm-btn" style="flex: 2; ${feedbackPendingBtnStyle}" disabled data-feedback-pending="1">
                                ${feedbackPendingBtnInner}
                            </button>
                        </div>
                        ${feedbackPendingHintHtml}
                    `;
                } else {
                    actionsHtml = `
                        <div class="action-row">
                            <button class="btn btn-secondary checkin-open-btn" style="flex: 1;" onclick="startTimer(${test.id}, '${safePackage}', false, '${safeOwnerUsername}')">
                                ${t.openBtn}
                            </button>
                            <button id="btn-confirm-${test.id}" class="btn checkin-confirm-btn" style="flex: 2;" disabled>
                                ${isIssueBlocked ? getIssueAwaitingFixLabel(test) : t.confirmStart}
                            </button>
                        </div>
                    `;
                }

                const hintHtml = renderCheckinRewardHint(test, testingDay, lang);
                actionsHtml += hintHtml;
            }
        } else if (test.status === 'done' && !test.isReadyToClaim) {
            // Done without claim opportunity (already claimed or ineligible)
            actionsHtml = '';
        }

        if(test.live_bridge && window.LiveCampaigns && window.LiveCampaigns.isControl(test,userTestingDay))actionsHtml+=window.LiveCampaigns.reports(test);
        const headerActions = [];
        if (isExternal) {
            if (safeOwnerUsername) {
                headerActions.push(`<button class="btn-icon" style="width: 36px; height: 36px; font-size: 16px; border: none; background: transparent;" onclick="return openTelegramProfile('${safeOwnerUsername}', event)">💬</button>`);
            }
            headerActions.push(renderTestCardDetailsButton(test.id));
        } else {
            headerActions.push(renderTestCardDetailsButton(test.id));
        }
        const trailingHtml = headerActions.length
            ? `<div style="display: flex; align-items: center; gap: 6px; margin-left: auto;" onclick="event.stopPropagation();">${headerActions.join('')}</div>`
            : '';

        const doneBadgeHtml = test.status === 'done' && !test.isReadyToClaim && !test.is_kicked_soft
            ? '<div class="done-watermark">' + window.escapeHTML(window.t('doneWatermarkText', {}, lang)) + '</div>'
            : '';
        const externalMetaChips = [];
        if (isExternal) {
            externalMetaChips.push(`<span class="meta-chip accent-blue">${window.escapeHTML(window.t('externalGuestMainListChip', {}, lang))}</span>`);
        }
        if (showGuestOriginChip) {
            externalMetaChips.push(renderGuestOriginChip(test.external_source));
        }
        const controlProofCatchupChipHtml = !isExternal && !isSoftTailCard
            ? renderControlProofCatchupChip(test, userTestingDay)
            : '';
        const cardHeaderMainHtml = `
            <div class="card-header-main">
                ${renderTestAvatarWithPhaseBadge(test, lang)}
                <div class="card-info" onclick="openProjectDetailsModal(${test.id}); event.stopPropagation();" style="cursor: pointer;">
                    <div class="card-title notranslate">${safeName}</div>
                    <div class="card-subtitle notranslate">${safeOwnerSubtitle}</div>
                </div>
            </div>`;

        const screenshotProofUploadPendingHtml = `
            <div class="card-header card-screenshot-proof-upload-pending__header">
                <div class="card-header-main">
                    ${renderTestAvatarWithPhaseBadge(test, lang)}
                    <div class="card-info">
                        <div class="card-title notranslate">${safeName}</div>
                        <div class="card-subtitle notranslate">${safeOwnerSubtitle}</div>
                    </div>
                </div>
            </div>
            <div class="screenshot-proof-upload-pending__status" role="status" aria-live="polite">
                <span class="screenshot-proof-upload-pending__spinner" aria-hidden="true"></span>
                <span>${window.escapeHTML(window.t(window.isReportConfirmationPending?.(test.id) ? 'checkinProofCardProcessing' : 'checkinProofCardUploading', {}, lang))}</span>
            </div>
            <div class="screenshot-proof-upload-pending__hint">
                ${window.escapeHTML(window.t('checkinProofCanTestNextApp', {}, lang))}
            </div>
        `;
        let cardContent = isScreenshotProofUploadPending ? screenshotProofUploadPendingHtml : `
            ${doneBadgeHtml}
            <div class="card-header" onclick="openProjectDetailsModal(${test.id})" style="cursor: pointer; user-select: none;">
                ${cardHeaderMainHtml}
                ${langBadge ? `<div style="display:flex; align-items:center; gap:6px; margin-left: 8px;" onclick="event.stopPropagation()">${langBadge}</div>` : ''}
                ${trailingHtml}
            </div>
            ${renderCompactMeta(null, test.active_testers_count, false, userTestingDay, test, { showTestersCount: false, extraParts: externalMetaChips.concat(controlProofCatchupChipHtml ? [controlProofCatchupChipHtml] : []).concat(window.PaidAppSetup ? PaidAppSetup.chips(test) : []) })}
            <div id="actions-${test.id}">
                ${actionsHtml}
            </div>
        `;

        if (shouldShowInDoneList) {
            const reminderHtml = getScreenshotReminderHtml(test);
            if (reminderHtml) {
                cardContent += reminderHtml;
            }
            card.innerHTML = cardContent;
            if (!isExternal && window.ProjectFeedback) ProjectFeedback.mountCard(card, test.id);
            doneFrag.appendChild(card);
            doneCount++;
        } else if (shouldShowInPendingList) {
            card.innerHTML = cardContent;
            if (test.isReadyToClaim) {
                card.dataset.grantReady = '1';
                pendingGrantCount++;
            }
            if (test.is_kicked_soft || test.isReadyToClaim) {
                card.dataset.actionRequired = '1';
                pendingActionCount++;
            }
            pendingFrag.appendChild(card);
            pendingCount++;
        } else if (shouldShowInActiveList) {
            if (test.join_type === 'bounty' || test.live_contract || (test.live_bridge && test.live_bridge.billing === 'live_contract')) card.dataset.contract = '1';
            if (isExternal) card.dataset.guestControl = '1';
            if (!isExternal) {
                cardContent = cardContent.replace(
                    '<div id="actions-' + test.id + '">',
                    '<div class="lx-partner-slot" data-partner-slot="' + test.id + '"></div><div id="actions-' + test.id + '">'
                );
            }
            card.innerHTML = cardContent;
            if (!isExternal && window.ProjectFeedback) ProjectFeedback.mountCard(card, test.id);
            activeFrag.appendChild(card);
            activeCount++;
        }
    });

    if (activeList) activeList.appendChild(activeFrag);
    if (doneList) doneList.appendChild(doneFrag);
    if (window.ProjectFeedback) ProjectFeedback.refreshCards();

    if (pendingList) {
        if (pendingFrag.children.length > 1) {
            const pendingCards = Array.from(pendingFrag.children);
            pendingCards.sort(function(a, b) {
                const actionDelta = Number(b.dataset.actionRequired || 0) - Number(a.dataset.actionRequired || 0);
                if (actionDelta !== 0) return actionDelta;
                return Number(b.dataset.grantReady || 0) - Number(a.dataset.grantReady || 0);
            });
            pendingCards.forEach(function(card) {
                pendingFrag.appendChild(card);
            });
        }
        pendingList.appendChild(pendingFrag);
    }

    const pendingNeedsAttention = pendingActionCount > 0;
    if (pendingCountNode) {
        pendingCountNode.innerText = pendingCount;
        pendingCountNode.classList.toggle('has-grant-attention', pendingNeedsAttention);
    }
    if (pendingSection) {
        pendingSection.style.display = pendingCount > 0 ? 'block' : 'none';
        pendingSection.classList.toggle('has-grant-attention', pendingNeedsAttention);
        pendingSection.classList.toggle('has-action-attention', pendingNeedsAttention);
        const pendingHeader = pendingSection.querySelector('.pending-release-section__header');
        if (pendingHeader) {
            pendingHeader.setAttribute(
                'aria-expanded',
                pendingSection.classList.contains('is-collapsed') ? 'false' : 'true'
            );
        }
        const pendingDesc = document.getElementById('t-pendingReleaseSectionDesc');
        if (pendingDesc) {
            refreshPendingReleaseSectionDesc(pendingNeedsAttention);
        }
    }
    if (pendingScrollWrap) pendingScrollWrap.classList.toggle('is-single', pendingCount <= 1);

    _updateDoneSectionVisibility(doneCount);

    var todayCountNode = document.getElementById('tests-today-count');
    if (todayCountNode) todayCountNode.textContent = String(activeCount);
    if (activeCount === 0 && pendingCount === 0 && externalGuestTestsCount === 0 && !document.querySelector('#install-queue-scroll > *, #live-incoming-carousel .lx-card, #offers-carousel .offer-card')) {
        activeList.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">🎉</div>
                <h3>${t.emptyTests}</h3>
                <p>${t.emptyTestsDesc}</p>
            </div>
        `;
    }

    if (window._restoreActiveTimer) window._restoreActiveTimer();
    if (typeof reapplyAllFeedbackCheckinPendingUi === 'function') reapplyAllFeedbackCheckinPendingUi();
    if (typeof restoreAccessProblemAccordions === 'function') restoreAccessProblemAccordions();
    if (typeof window.updateTestsRefreshUi === 'function') window.updateTestsRefreshUi();
    refreshMyTestsSectionHandoffs();
    if (typeof window.markTestsViewClean === 'function') window.markTestsViewClean();
    if (typeof window.paintLivePartnerBanners === 'function') window.paintLivePartnerBanners();
    if (typeof window.applyTestsFilters === 'function') window.applyTestsFilters();
    restoreTestsViewportAnchor(viewportAnchor);
}

function _isMyTestsSectionVisible(el) {
    if (!el) return false;
    if (el.hidden) return false;
    if (el.style && el.style.display === 'none') return false;
    return !!(el.offsetWidth > 0 || el.offsetHeight > 0 || (el.getClientRects && el.getClientRects().length > 0));
}

function refreshMyTestsSectionHandoffs() {
    var tab = document.getElementById('tab-tests');
    if (!tab) return;

    tab.querySelectorAll('.ts-handoff-glow').forEach(function(node) {
        node.classList.remove('ts-handoff-glow');
        node.style.removeProperty('--ts-handoff-accent');
    });

    var zones = [
        {
            id: 'my-tests-list',
            accent: null,
            isVisible: function() {
                return !!(
                    document.querySelector('#tests-list > .card') ||
                    document.querySelector('#tests-list > .empty-state')
                );
            },
            getTrail: function() {
                var cards = document.querySelectorAll('#tests-list > .card');
                if (cards.length) return cards[cards.length - 1];
                return document.querySelector('#tests-list > .empty-state');
            },
        },
        {
            id: 'external-tests-section',
            accent: 'var(--guest-surface-accent, #3eb9cd)',
            isVisible: function() {
                return _isMyTestsSectionVisible(document.getElementById('external-tests-section'));
            },
            getTrail: function() {
                var section = document.getElementById('external-tests-section');
                if (section && section.classList.contains('is-collapsed')) {
                    return section.querySelector('.external-tests-section__header') || section;
                }
                return document.getElementById('external-tests-scroll-wrap') || section;
            },
        },
        {
            id: 'pending-release-section',
            accent: '#ffb84d',
            isVisible: function() {
                return _isMyTestsSectionVisible(document.getElementById('pending-release-section'));
            },
            getTrail: function() {
                var section = document.getElementById('pending-release-section');
                if (section && section.classList.contains('is-collapsed')) {
                    return section.querySelector('.pending-release-section__header') || section;
                }
                return document.getElementById('pending-release-scroll-wrap') || section;
            },
        },
        {
            id: 'done-section',
            accent: '#34c759',
            isVisible: function() {
                return _isMyTestsSectionVisible(document.getElementById('done-section'));
            },
            getTrail: function() { return null; },
        },
    ];

    var visible = zones.filter(function(zone) {
        return typeof zone.isVisible === 'function' && zone.isVisible();
    });

    for (var i = 1; i < visible.length; i++) {
        var nextZone = visible[i];
        var prevZone = visible[i - 1];
        if (!nextZone.accent || typeof prevZone.getTrail !== 'function') continue;
        var trail = prevZone.getTrail();
        if (!trail) continue;
        trail.classList.add('ts-handoff-glow');
        trail.style.setProperty('--ts-handoff-accent', nextZone.accent);
    }
}

function renderCompletedTests(completedTests) {
    const doneList = document.getElementById('done-list');
    doneList.innerHTML = '';

    let doneCount = 0;

    completedTests.forEach((test) => {
        const card = document.createElement('div');
        card.className = 'card card-done done-today-card';
        card.id = `test-card-${test.id}`;
        const userTestingDay = getResolvedTestingDay(test);
        const safeOwnerUsername = escapeInlineJsString(test.owner_username || '');
        const safeName = window.escapeHTML(test.name || test.package || window.t('unknownLabel', {}, lang));
        const safeOwnerSubtitle = window.escapeHTML(buildTestOwnerSubtitle(test));

        const actionsHtml = '';

        const headerActions = [];
        if (test.owner_username) {
            headerActions.push(`<button class="btn-icon" style="width: 36px; height: 36px; font-size: 16px; border: none; background: transparent;" onclick="return openTelegramProfile('${safeOwnerUsername}', event)">💬</button>`);
        }
        if (isRegularTestingPhaseCard(test)) {
            headerActions.push(renderTestCardDetailsButton(test.id));
        }
        headerActions.push(`<button class="btn-icon" style="width: 36px; height: 36px; font-size: 16px; border: none; background: transparent; color: #ff3b30;" onclick="openLeaveOrDropFromTest(${test.id}, event)">🗑️</button>`);
        const ownerBtnHtml = `<div style="display: flex; align-items: center; gap: 6px; margin-left: auto;" onclick="event.stopPropagation();">${headerActions.join('')}</div>`;

        let devInfoHtml = '';
        var ownerNote = window.PaidAppSetup && PaidAppSetup.publicNote ? PaidAppSetup.publicNote(test) : (test.owner_comment_visible === false ? '' : String(test.instructions || '').trim());
        if (ownerNote) {
            devInfoHtml = `
                <details class="dev-instruction" onclick="event.stopPropagation();">
                    <summary>${t.devInfo} <span class="details-arrow">▼</span></summary>
                    <div class="dev-instruction-body">${escapeHtmlWithBreaks(ownerNote)}</div>
                </details>
            `;
        }

        let cardContent = `
            <div class="done-watermark">${window.escapeHTML(window.t('doneWatermarkText', {}, lang))}</div>
            <div class="card-header" onclick="openProjectDetailsModal(${test.id})" style="cursor: pointer; user-select: none;">
                <div class="card-header-main">
                    ${renderTestAvatarWithPhaseBadge(test, lang)}
                    <div class="card-info" onclick="openProjectDetailsModal(${test.id}); event.stopPropagation();" style="cursor: pointer;">
                        <div class="card-title notranslate">${safeName}</div>
                        <div class="card-subtitle notranslate">${safeOwnerSubtitle}</div>
                    </div>
                </div>
                ${ownerBtnHtml}
            </div>
            ${renderCompactMeta(null, test.active_testers_count, false, userTestingDay, test, { showTestersCount: false })}
            ${devInfoHtml}
            <div id="actions-${test.id}">
                ${actionsHtml}
            </div>
        `;

        const reminderHtml = getScreenshotReminderHtml(test);
        if (reminderHtml) {
            cardContent += reminderHtml;
        }

        card.innerHTML = cardContent;
        if (window.ProjectFeedback) ProjectFeedback.mountCard(card, test.id);
        doneList.appendChild(card);
        doneCount++;
    });

    _updateDoneSectionVisibility(doneCount);
}

function _updateDoneSectionVisibility(doneCount) {
    var doneSection = document.getElementById('done-section');
    if (!doneSection) return;
    var countNode = document.getElementById('done-count');
    if (countNode) countNode.innerText = String(doneCount || 0);
    var testsTab = document.getElementById('tab-tests');
    var isTestsActive = !!(testsTab && testsTab.classList.contains('active'));
    doneSection.style.display = (isTestsActive && doneCount > 0) ? 'block' : 'none';
    refreshMyTestsSectionHandoffs();
}

function toggleExternalTestsSection() {
    var section = document.getElementById('external-tests-section');
    if (!section) return;
    var collapsed = section.classList.toggle('is-collapsed');
    var header = section.querySelector('.external-tests-section__header');
    if (header) header.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    if (typeof tg !== 'undefined' && tg.HapticFeedback) tg.HapticFeedback.selectionChanged();
    refreshMyTestsSectionHandoffs();
}

function refreshPendingReleaseSectionDesc(needsAttentionOverride) {
    var section = document.getElementById('pending-release-section');
    var pendingDesc = document.getElementById('t-pendingReleaseSectionDesc');
    if (!section || !pendingDesc) return;
    var needsAttention = typeof needsAttentionOverride === 'boolean'
        ? needsAttentionOverride
        : section.classList.contains('has-action-attention');
    var collapsed = section.classList.contains('is-collapsed');
    pendingDesc.textContent = (needsAttention && collapsed)
        ? window.t('pendingReleaseSectionActionDesc', {}, lang)
        : window.t('pendingReleaseSectionDesc', {}, lang);
}

function togglePendingReleaseSection() {
    var section = document.getElementById('pending-release-section');
    if (!section) return;
    var collapsed = section.classList.toggle('is-collapsed');
    var header = section.querySelector('.pending-release-section__header');
    if (header) header.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    refreshPendingReleaseSectionDesc();
    if (typeof tg !== 'undefined' && tg.HapticFeedback) tg.HapticFeedback.selectionChanged();
    refreshMyTestsSectionHandoffs();
}

function resolveTestPlayStoreUrl(test) {
    if (!test) return '';
    var explicit = String(test.play_store_url || '').trim();
    if (/^https?:\/\//i.test(explicit)) return explicit;
    var pkg = String(test.package || test.package_name || test.external_package_name || '').trim();
    if (!pkg) return '';
    return 'https://play.google.com/store/apps/details?id=' + encodeURIComponent(pkg);
}

function openKickedTestPlayStore(appId) {
    var safeAppId = Number(appId || 0);
    var test = (typeof myTests !== 'undefined' && Array.isArray(myTests))
        ? myTests.find(function(item) { return Number(item.id) === safeAppId; })
        : null;
    var url = resolveTestPlayStoreUrl(test);
    if (!url) {
        showToast(window.t('kickedSoftUninstallMissing', {}, lang));
        return;
    }
    if (typeof tg !== 'undefined' && tg.HapticFeedback) tg.HapticFeedback.selectionChanged();
    try {
        if (typeof tg !== 'undefined' && typeof tg.openLink === 'function') {
            tg.openLink(url);
            return;
        }
    } catch (e) {}
    window.open(url, '_blank', 'noopener,noreferrer');
}

async function dismissKickedTestCard(appId, progressId) {
    var safeAppId = Number(appId || 0);
    if (safeAppId <= 0) return;
    try {
        var response = await fetch(API_BASE + '/tests/' + safeAppId + '/dismiss_kicked', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(withInitData({})),
        });
        var data = await response.json();
        if (!response.ok || data.status !== 'success') {
            showToast(getApiErrorMessage(data, 'loadError'));
            return;
        }
        if (typeof _removeLocalTest === 'function') {
            _removeLocalTest(safeAppId);
        } else {
            myTests = (myTests || []).filter(function(test) {
                return Number(test.id) !== safeAppId;
            });
        }
        if (typeof persistTestsCacheSnapshot === 'function') {
            persistTestsCacheSnapshot();
        }
        if (window.tg && window.tg.HapticFeedback) {
            window.tg.HapticFeedback.notificationOccurred('success');
        }
        showToast(window.t('kickedSoftArchiveDone', {}, lang));
        if (typeof window.renderTests === 'function') {
            window.renderTests(true);
        }
    } catch (error) {
        console.error('Dismiss kicked test error:', error);
        showToast(getApiErrorMessage(error && error.message, 'networkError'));
    }
}

Object.assign(window, {
    renderEditCreatedAtMeta,
    dismissKickedTestCard,
    openKickedTestPlayStore,
    resolveTestPlayStoreUrl,
    renderEvents,
    toggleEventsExpanded,
    getUserTestingDay,
    getExternalCurrentTestingDay,
    isMandatoryScreenshotDay,
    getOwnerActiveStatus,
    isProjectSynced,
    showGrantBreakdownAlertById,
    getGrantEstimateData,
    buildGrantSkipDots,
    getActiveContractPossibleTotal,
    getContractPossibleTotalReward,
    getScreenshotReminderHtml,
    openTodayCheckinReport,
    renderCompactMeta,
    openTelegramProfile,
    renderIncomingOffers,
    renderTests,
    renderCompletedTests,
    refreshMyTestsSectionHandoffs,
    activateExternalContinueModeFromUi,
    showOwnerLastSeenToast,
    getAvailableMutualProjectsForOwner,
    getMutualOfferProjectChoicesForOwner,
    getExistingMutualTargetLink,
    isExternalNormalCheckinDay,
    getExternalConfirmButtonClasses,
    togglePendingReleaseSection,
    toggleExternalTestsSection,
});

function renderCheckinRewardHint(test, testingDay, lang) {
    const isBounty = test.join_type === 'bounty';
    const isOvertime = testingDay >= 15;
    const karmaVal = isOvertime ? '0.1' : '0';
    const holdAmount = isBounty && Number(test.bounty_per_tester || 0) > 0
        ? Math.round(Number(test.bounty_per_tester) * 0.35)
        : 0;
    const holdAmountFormatted = typeof formatUiAmount === 'function'
        ? formatUiAmount(holdAmount, 1)
        : String(holdAmount);
    
    if (isOvertime) {
        const calculatedBust = typeof test.exact_daily_reward !== 'undefined' ? Number(test.exact_daily_reward) : 0;
        if (calculatedBust > 0) {
            const calculatedBustFormatted = typeof formatUiAmount === 'function' ? formatUiAmount(calculatedBust, 1) : calculatedBust.toFixed(1);
            return `<div class="notranslate" style="text-align:center;margin-top:6px;font-size:12px;color:var(--hint-color);">${window.escapeHTML(window.t('testerCheckinHintBoth', { bust: calculatedBustFormatted, karma: karmaVal }, lang))}</div>`;
        } else {
            return `<div class="notranslate" style="text-align:center;margin-top:6px;font-size:12px;color:var(--hint-color);">${window.escapeHTML(window.t('testerCheckinHintKarma', { karma: karmaVal }, lang))}</div>`;
        }
    } else {
        let html = '';
        if (isBounty && testingDay === 14 && holdAmount > 0 && test.status !== 'done') {
            html += `<div class="hold-bonus-day-banner notranslate">${window.escapeHTML(window.t('holdBonusTodayBanner', { amount: holdAmountFormatted }, lang))}</div>`;
        }
        if (isBounty && test.bounty_per_tester > 0) {
            const calculatedBust = typeof test.exact_daily_reward !== 'undefined' ? Number(test.exact_daily_reward) : (test.bounty_per_tester * 0.65 / 14);
            const calculatedBustFormatted = typeof formatUiAmount === 'function' ? formatUiAmount(calculatedBust, 1) : calculatedBust.toFixed(1);
            html += `<div class="notranslate" style="text-align:center;margin-top:6px;font-size:12px;color:var(--hint-color);">${window.escapeHTML(window.t('testerCheckinHintBust', { bust: calculatedBustFormatted }, lang))}</div>`;
            if (testingDay === 14 && holdAmount > 0 && test.status !== 'done') {
                html += `<div class="notranslate" style="text-align:center;margin-top:4px;font-size:11px;color:var(--hint-color);">${window.escapeHTML(window.t('holdBonusTodayHint', { amount: holdAmountFormatted }, lang))}</div>`;
            }
        }
        return html;
    }
}

function openBountyInfoModal(testId, event) {
    if (event) {
        event.stopPropagation();
        event.preventDefault();
    }
    const test = myTests.find(item => Number(item.id) === Number(testId));
    if (!test) return;

    const bounty = Number(test.bounty_per_tester || 0);
    const checkinsReward = Math.round(bounty * 0.65);
    const holdReward = Math.round(bounty * 0.35);
    const formatAmount = typeof formatBustAmount === 'function'
        ? formatBustAmount
        : function(value) { return String(value) + ' $BUST'; };
    const T = (key, vars) => window.t(key, vars || {}, lang) || key;
    const grant = typeof getGrantEstimateData === 'function'
        ? getGrantEstimateData(test)
        : { base: 50, karmaBonus: 0, perfectBonus: 50, skips: 0, eligible: true, total: 100 };
    const grantTotal = Math.max(0, Number(grant.total || 0));
    const grandTotal = bounty + grantTotal;

    const projectEl = document.getElementById('bounty-info-project');
    if (projectEl) {
        const safeName = window.escapeHTML(test.name || T('unknownLabel'));
        const safePackage = window.escapeHTML(test.package_name || '');
        const iconHtml = typeof renderIcon === 'function'
            ? renderIcon(test.name || '', test.icon_url)
            : '';
        projectEl.innerHTML = iconHtml +
            '<div class="card-info">' +
                '<div class="card-title notranslate">' + safeName + '</div>' +
                (safePackage ? '<div class="card-subtitle notranslate">' + safePackage + '</div>' : '') +
            '</div>';
    }

    const setText = function(id, value) {
        const el = document.getElementById(id);
        if (el) el.textContent = value;
    };
    setText('bounty-info-title', T('activeContractRewardTitle'));
    setText('bounty-info-intro', T('activeContractRewardIntro'));
    setText('bounty-info-owner-total', formatAmount(bounty));
    setText('bounty-info-owner-compact', formatAmount(bounty));
    setText('bounty-info-checkins', formatAmount(checkinsReward));
    setText('bounty-info-hold', formatAmount(holdReward));
    setText('bounty-info-grand-total', '~' + formatAmount(grandTotal));
    setText('bounty-info-grant-compact', grant.eligible === false
        ? formatAmount(0)
        : ('~' + formatAmount(grantTotal)));

    const setKeyText = function(selector, key) {
        const el = document.querySelector(selector);
        if (el) el.textContent = T(key);
    };
    setKeyText('#bounty-info-modal .jb-total-label', 'joinBountyTotalLabel');
    setKeyText('#bounty-info-owner-accordion .jb-accordion-title', 'joinBountyOwnerBlockTitle');
    setKeyText('#bounty-info-owner-accordion .jb-accordion-sub', 'joinBountyOwnerCompactSub');
    setKeyText('#bounty-info-grant-accordion .jb-accordion-title', 'joinBountyGrantBlockTitle');
    setKeyText('#bounty-info-grant-accordion .jb-accordion-sub', 'joinBountyGrantCompactSub');
    setKeyText('#bounty-info-modal .join-bounty-reward-title', 'joinBountyRewardLabel');
    setKeyText('#bounty-info-modal .join-bounty-reward-row span[data-i18n="joinBountyCheckinsLabel"]', 'joinBountyCheckinsLabel');
    setKeyText('#bounty-info-modal .join-bounty-reward-row span[data-i18n="joinBountyHoldLabel"]', 'joinBountyHoldLabel');
    setKeyText('#bounty-info-modal .join-bounty-reward-hint', 'joinBountyHoldAutoHint');
    setKeyText('#bounty-info-modal .join-bounty-confirm-warning span', 'bountyModalWarningText');
    setKeyText('#bounty-info-modal .btn.btn-primary', 'ppcModalBufferOk');

    const breakdownEl = document.getElementById('bounty-info-total-breakdown');
    if (breakdownEl) {
        breakdownEl.innerHTML =
            T('joinBountyContractPart') + ' <span class="jb-total-part notranslate">' + formatAmount(bounty) + '</span>' +
            ' + ' +
            T('joinBountyGrantPart') + ' <span class="jb-total-part notranslate">' +
            (grant.eligible === false ? formatAmount(0) : ('~' + formatAmount(grantTotal))) +
            '</span>';
    }

    const grantEl = document.getElementById('bounty-info-grant');
    if (grantEl) {
        if (typeof window._buildJoinBountyGrantPreviewHtml === 'function') {
            grantEl.innerHTML = window._buildJoinBountyGrantPreviewHtml(grant);
        } else if (typeof _buildJoinBountyGrantPreviewHtml === 'function') {
            grantEl.innerHTML = _buildJoinBountyGrantPreviewHtml(grant);
        } else {
            grantEl.innerHTML = '';
        }
    }

    const ownerAccordion = document.getElementById('bounty-info-owner-accordion');
    if (ownerAccordion) ownerAccordion.open = false;
    const grantAccordion = document.getElementById('bounty-info-grant-accordion');
    if (grantAccordion) grantAccordion.open = false;
    [ownerAccordion, grantAccordion].forEach(function(el) {
        if (!el || el.dataset.jbBound) return;
        el.dataset.jbBound = '1';
        el.addEventListener('toggle', function() {
            if (tg && tg.HapticFeedback) tg.HapticFeedback.selectionChanged();
        });
    });

    const modal = document.getElementById('bounty-info-modal');
    if (modal) {
        modal.classList.add('active');
        if (tg.HapticFeedback) tg.HapticFeedback.selectionChanged();
    }
}

function closeBountyInfoModal(event) {
    if (event) {
        event.stopPropagation();
    }
    const modal = document.getElementById('bounty-info-modal');
    if (modal) {
        modal.classList.remove('active');
    }
}

let _currentInfoModalTest = null;

function renderTestAvatarWithPhaseBadge(test, lang) {
    const userTestingDay = getResolvedTestingDay(test);
    const extraPaid = Number(test.paid_protection_days || test.purchased_protection_days || 0);
    const isInSafetyBuffer = !!test.is_pending_completion || (userTestingDay >= 15 && userTestingDay > 14 + extraPaid);
    
    let phaseClass = '';
    let phaseIcon = '';
    
    if (isInSafetyBuffer) {
        phaseClass = 'buffer-phase';
        phaseIcon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="width: 10px; height: 10px; display: block;">
            <path d="M5 2h14M5 22h14M19 2v6a7 7 0 0 1-4.22 6.4L12 16l-2.78-1.6A7 7 0 0 1 5 8V2Z"/>
            <path d="M5 22v-6a7 7 0 0 1 4.22-6.4L12 8l2.78 1.6A7 7 0 0 1 19 14v6Z"/>
        </svg>`;
    } else if (userTestingDay >= 15) {
        phaseClass = 'protection-phase';
        phaseIcon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="width: 10px; height: 10px; display: block;">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
        </svg>`;
    } else {
        phaseClass = 'active-phase';
        phaseIcon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="width: 10px; height: 10px; display: block;">
            <path d="M10 2v8L4.36 20.62a1 1 0 0 0 .86 1.38h13.56a1 1 0 0 0 .86-1.38L14 10V2Z"/>
            <path d="M8.5 2h7M10 10h4M8.5 15h7"/>
        </svg>`;
    }
    
    return `
        <div class="project-avatar-container" onclick="openPhaseInfoModal(${test.id}, event); event.stopPropagation();" style="cursor: pointer; user-select: none;">
            ${renderIcon(test.name || test.package || window.t('unknownLabel', {}, lang), test.icon_url)}
            <div class="project-phase-badge-overlay ${phaseClass}">
                ${phaseIcon}
            </div>
        </div>
    `;
}

function openPhaseInfoModal(testId, event) {
    if (event) {
        event.preventDefault();
        event.stopPropagation();
    }
    const test = myTests.find(item => item.id === testId);
    if (!test) return;
    
    _currentInfoModalTest = test;
    
    const userTestingDay = getResolvedTestingDay(test);
    const extraPaid = Number(test.paid_protection_days || test.purchased_protection_days || 0);
    const isInSafetyBuffer = !!test.is_pending_completion || (userTestingDay >= 15 && userTestingDay > 14 + extraPaid);
    
    let titleEmoji = '';
    let titleText = '';
    let bodyText = '';
    let showRewards = false;
    let showLeaveLink = false;
    
    if (isInSafetyBuffer) {
        // Buffer phase
        titleEmoji = '⏳';
        titleText = window.t('ppcModalBufferTitle', {}, lang) || (lang === 'ru' ? 'Буфер безопасности ⏳' : 'Safety Buffer ⏳');
        // Clean out trailing emoji if translated key has it
        titleText = titleText.replace(/⏳/g, '').trim();
        bodyText = window.t('ppcModalBufferText', {}, lang) || (lang === 'ru'
            ? 'Пожалуйста, не удаляйте приложение, пока владелец официально не завершит проект. Как только это произойдет, вы получите уведомление, а приложение исчезнет из списка активных тестов.'
            : 'Please do not delete the app until the owner officially completes the project. Once that happens, you will receive a notification, and the app will disappear from the list of active tests.');
        showRewards = false;
        showLeaveLink = false;
    } else if (userTestingDay >= 15) {
        // Protection phase
        titleEmoji = '🛡️';
        titleText = window.t('ppcModalProtectionTitle', {}, lang) || (lang === 'ru' ? 'Проект под защитой 🛡️' : 'Project under protection 🛡️');
        titleText = titleText.replace(/🛡️/g, '').trim();
        bodyText = window.t('ppcModalProtectionText', {}, lang) || (lang === 'ru'
            ? 'Тестирование продолжается из-за рассинхронизации дней с Google Play. Владелец указал реальные дни тестирования. Не удаляйте приложение, иначе сбросится весь прогресс и вы потеряете награды!'
            : 'Testing continues due to synchronization discrepancy with Google Play. The owner has specified the actual testing days. Do not delete the app, otherwise all progress will be reset and you will lose your rewards!');
        showRewards = true;
        showLeaveLink = true;
        
        // Calculate reward pool share
        const estimatedShare = typeof test.exact_daily_reward !== 'undefined' ? Number(test.exact_daily_reward) : 0;
        const shareFormatted = typeof formatUiAmount === 'function' ? formatUiAmount(estimatedShare, 1) : estimatedShare.toFixed(1);
        
        const rewardValue = `${shareFormatted} BUST / ${lang === 'ru' ? 'день' : 'day'}`;
        const rewardValEl = document.getElementById('ppc-phase-modal-reward-value');
        if (rewardValEl) rewardValEl.innerText = rewardValue;
        
        // Karma bonus label
        const karmaBonusLabelEl = document.querySelector('#ppc-phase-info-modal .karma-boost .ppc-reward-split-label');
        if (karmaBonusLabelEl) {
            karmaBonusLabelEl.innerText = window.t('ppcModalKarmaBonus', {}, lang) || (lang === 'ru' ? 'Повышенная карма + 0,1' : 'Increased karma +0.1');
        }
    } else {
        // Active phase (days 1-14)
        titleEmoji = '🧪';
        titleText = window.t('ppcModalActiveTitle', {}, lang) || (lang === 'ru' ? 'Активная фаза тестирования' : 'Active testing phase');
        titleText = titleText.replace(/🧪/g, '').trim();
        bodyText = window.t('ppcModalActiveText', {}, lang) || (lang === 'ru'
            ? 'Проект находится в основной фазе. Тестируйте приложение, ищите баги и предлагайте идеи! За качественный фидбек вы можете заработать дополнительную карму ☯️ (+1.5 или +3) и неограниченное количество💎$BUST.'
            : 'The project is in the primary phase. Test the app, look for bugs, and suggest ideas! For high-quality feedback, you can earn extra karma ☯️ (+1.5 or +3) and unlimited 💎$BUST.');
        showRewards = false;
        showLeaveLink = false;
    }
    
    // Populate modal DOM
    const titleEl = document.getElementById('ppc-phase-modal-title');
    const textEl = document.getElementById('ppc-phase-modal-text');
    const rewardsContainer = document.getElementById('ppc-phase-rewards-container');
    const leaveLinkContainer = document.getElementById('ppc-phase-leave-link-container');
    const okBtnEl = document.getElementById('ppc-phase-modal-ok-btn');
    
    if (titleEl) {
        titleEl.innerHTML = `${titleEmoji} <span id="ppc-phase-modal-title-text">${window.escapeHTML(titleText)}</span>`;
    }
    if (textEl) {
        textEl.innerText = bodyText;
    }
    if (rewardsContainer) {
        rewardsContainer.style.display = showRewards ? 'flex' : 'none';
    }
    if (leaveLinkContainer) {
        leaveLinkContainer.style.display = showLeaveLink ? 'block' : 'none';
    }
    if (okBtnEl) {
        if (userTestingDay >= 15 && !isInSafetyBuffer) {
            okBtnEl.innerText = window.t('ppcModalProtectionOk', {}, lang) || (lang === 'ru' ? 'Понятно, продолжаю тест' : 'Understood, continuing test');
        } else {
            okBtnEl.innerText = window.t('ppcModalBufferOk', {}, lang) || (lang === 'ru' ? 'Понятно' : 'Understood');
        }
    }
    
    const modal = document.getElementById('ppc-phase-info-modal');
    if (modal) modal.classList.add('active');
}

function closePhaseInfoModal(event) {
    if (event && event.target !== document.getElementById('ppc-phase-info-modal')) return;
    const modal = document.getElementById('ppc-phase-info-modal');
    if (modal) modal.classList.remove('active');
}

function ppcPhaseModalLeave(event) {
    if (event) {
        event.preventDefault();
        event.stopPropagation();
    }
    const test = _currentInfoModalTest;
    closePhaseInfoModal();
    if (!test) return;
    
    // Call the unified termination sheet
    if (typeof openLeaveOrDropFromTest === 'function') {
        openLeaveOrDropFromTest(test.id, event);
        return;
    }
    if (typeof isMutualExitFlow === 'function' && isMutualExitFlow(test)) {
        if (typeof openLeaveMutualModal === 'function') openLeaveMutualModal(test.id, event);
    } else {
        if (typeof openDropTestModal === 'function') openDropTestModal(test.id, event);
    }
}

function formatKickLeaveReason(leaveReasonRaw, lang) {
    if (!leaveReasonRaw) return '';
    let reasonDisplay = String(leaveReasonRaw || '').trim();
    // 1. Strip all system prefixes
    reasonDisplay = reasonDisplay
        .replace(/^(safe_break_kick|justified_inactive_kick|disputed_active_kick|safe_exit|justified_exit|costly_exit|mutual_debt_abandoned|abandoned|dropped|kicked_by_owner|reciprocal_unlinked_(kick|leave|drop)):\s*/gi, '')
        .replace(/^(safe_break_kick|justified_inactive_kick|disputed_active_kick|safe_exit|justified_exit|costly_exit|mutual_debt_abandoned|abandoned|dropped|kicked_by_owner|reciprocal_unlinked_(kick|leave|drop))$/gi, '')
        .trim();

    const reasonCodeMap = {
        no_response: window.t('kickReasonNoResponse', {}, lang) || 'Нет связи',
        inactive: window.t('kickReasonInactivity', {}, lang) || 'Не выполняет чекины',
        inactive_partner: window.t('kickReasonInactivity', {}, lang) || 'Неактивность партнёра',
        violation: window.t('kickReasonViolation', {}, lang) || 'Нарушение договорённостей',
        took_by_mistake: window.t('leaveReasonMistake', {}, lang) || 'Взял проект по ошибке',
        not_suitable: window.t('leaveReasonNotSuitable', {}, lang) || 'Не подходит',
        other: window.t('kickReasonOther', {}, lang) || 'Другое',
        'другое': window.t('kickReasonOther', {}, lang) || 'Другое',
    };

    const codeMatch = reasonDisplay.match(/^(no_response|inactive_partner|inactive|violation|took_by_mistake|not_suitable|other|другое)(?:\s*:\s*(.*))?$/i);
    if (codeMatch) {
        const key = String(codeMatch[1] || '').toLowerCase();
        const mapped = reasonCodeMap[key] || codeMatch[1];
        const note = String(codeMatch[2] || '').trim();
        if (note) {
            const cleanNote = note.replace(/^(other|другое):\s*/i, '').trim();
            if (key === 'other' || key === 'другое') {
                return cleanNote ? (mapped + ': ' + cleanNote) : mapped;
            }
            return cleanNote ? (mapped + ' (' + cleanNote + ')') : mapped;
        }
        return mapped;
    }
    return reasonDisplay;
}
window.formatKickLeaveReason = formatKickLeaveReason;

function showKickPenaltyDetailsModal(testId, role) {
    var lang = (typeof getLang === 'function') ? getLang() : 'ru';
    var test = null;
    if (Array.isArray(window.myTests)) {
        test = window.myTests.find(function(t) { return Number(t.id || t.app_id || 0) === Number(testId); });
    }
    if (!test) return;

    var leaveReason = String(test.leave_reason || '').trim();
    var isSafeBreak = /safe_break_kick/i.test(leaveReason);
    var isDisputed = !isSafeBreak && /disputed_active_kick/i.test(leaveReason);
    var checkins = Number(test.checkins_count != null ? test.checkins_count : (test.checkins || 0));
    var skips = Number(test.skips_count != null ? test.skips_count : 0);

    var statusText = isSafeBreak
        ? (window.t('kickDetailsTesterStatusSafeBreak', {}, lang) || 'Безопасный период (<24ч от старта)')
        : (isDisputed
            ? window.t('kickDetailsTesterStatusActive', {}, lang)
            : window.t('kickDetailsTesterStatusInactive', {}, lang));
    var statusClass = isSafeBreak ? 'safe' : (isDisputed ? 'active' : 'inactive');

    var skipsValueText = isSafeBreak
        ? (window.t('kickDetailsSkipsValueSafeBreak', { skips: skips }, lang) || (skips + ' (в пределах безопасного окна)'))
        : (isDisputed
            ? window.t('kickDetailsSkipsValueDisputed', { skips: skips }, lang)
            : window.t('kickDetailsSkipsValueJustified', { skips: skips }, lang));

    var riPenalty = Number(test.ri_penalty || (test.bad_periods_count && test.bad_periods_count >= 1 ? 15 : 8));
    if (!(riPenalty > 0)) riPenalty = 8;

    // Tester metrics
    var testerBadgeText = isSafeBreak
        ? (window.t('kickDetailsStatusSafe', {}, lang) || 'Безопасно')
        : (isDisputed
            ? window.t('kickDetailsStatusProtected', {}, lang)
            : window.t('kickDetailsStatusInactivity', {}, lang));
    var testerBadgeClass = (isSafeBreak || isDisputed) ? 'safe' : 'warning';

    var testerKarmaVal = (isSafeBreak || isDisputed)
        ? window.t('kickDetailsKarmaProtected', {}, lang)
        : window.t('kickDetailsKarmaJustifiedTester', {}, lang);
    var testerKarmaClass = (isSafeBreak || isDisputed) ? 'neutral' : 'danger';

    var testerRiVal = isSafeBreak
        ? (window.t('kickDetailsRiSafeBreak', {}, lang) || 'Без штрафа (безопасный период)')
        : (isDisputed
            ? window.t('kickDetailsRiProtectedTester', {}, lang)
            : window.t('kickDetailsRiInactiveTester', {}, lang));
    var testerRiClass = (isSafeBreak || isDisputed) ? 'safe' : 'danger';

    // Owner metrics
    var ownerBadgeText = isSafeBreak
        ? (window.t('kickDetailsStatusSafe', {}, lang) || 'Безопасно')
        : (isDisputed
            ? window.t('kickDetailsStatusPenalty', {}, lang)
            : window.t('kickDetailsStatusJustified', {}, lang));
    var ownerBadgeClass = isSafeBreak ? 'safe' : (isDisputed ? 'danger' : 'safe');

    var ownerKarmaVal = isSafeBreak
        ? window.t('kickDetailsKarmaJustifiedOwner', {}, lang)
        : (isDisputed
            ? (window.t('kickDetailsKarmaPenaltyOwner', {}, lang) || '-3.0 (списание за спорный кик)')
            : window.t('kickDetailsKarmaJustifiedOwner', {}, lang));
    var ownerKarmaClass = isDisputed ? 'danger' : 'neutral';

    var ownerRiVal = isSafeBreak
        ? (window.t('kickDetailsRiSafeBreak', {}, lang) || 'Без штрафа (безопасный период)')
        : (isDisputed
            ? window.t('kickDetailsRiDisputedOwner', { ri_penalty: String(riPenalty) }, lang)
            : window.t('kickDetailsRiJustifiedOwner', {}, lang));
    var ownerRiClass = isDisputed ? 'danger' : 'safe';

    var html = '' +
        '<div class="kick-analytics-modal">' +
            '<div class="kick-analytics-header">' +
                '<div class="kick-analytics-title">' + window.escapeHTML(window.t('kickDetailsTitle', {}, lang)) + '</div>' +
                '<div class="kick-analytics-subtitle">' + window.escapeHTML(window.t('kickDetailsSubtitle', {}, lang)) + '</div>' +
            '</div>' +

            '<div class="kick-analytics-card">' +
                '<div class="kick-analytics-row">' +
                    '<span class="kick-analytics-label">' + window.escapeHTML(window.t('kickDetailsStatusLabel', {}, lang)) + '</span>' +
                    '<span class="kick-analytics-value ' + statusClass + '">' + window.escapeHTML(statusText) + '</span>' +
                '</div>' +
                '<div class="kick-analytics-row">' +
                    '<span class="kick-analytics-label">' + window.escapeHTML(window.t('kickDetailsCheckinsLabel', {}, lang)) + '</span>' +
                    '<span class="kick-analytics-value">' + window.escapeHTML(window.t('kickDetailsCheckinsValue', { checkins: checkins }, lang)) + '</span>' +
                '</div>' +
                '<div class="kick-analytics-row">' +
                    '<span class="kick-analytics-label">' + window.escapeHTML(window.t('kickDetailsSkipsLabel', {}, lang)) + '</span>' +
                    '<span class="kick-analytics-value">' + window.escapeHTML(skipsValueText) + '</span>' +
                '</div>' +
            '</div>' +

            '<div class="kick-analytics-section-title">' + window.escapeHTML(window.t('kickDetailsImpactSectionTitle', {}, lang)) + '</div>' +

            '<!-- Tester Box -->' +
            '<div class="kick-analytics-box">' +
                '<div class="kick-analytics-box-header">' +
                    '<span class="kick-analytics-role">' + window.escapeHTML(window.t('kickDetailsRoleTester', {}, lang)) + '</span>' +
                    '<span class="kick-analytics-badge ' + testerBadgeClass + '">' + window.escapeHTML(testerBadgeText) + '</span>' +
                '</div>' +
                '<div class="kick-analytics-grid">' +
                    '<div class="kick-analytics-cell">' +
                        '<div class="kick-analytics-cell-title">' + window.escapeHTML(window.t('kickDetailsKarmaTitle', {}, lang)) + '</div>' +
                        '<div class="kick-analytics-cell-val ' + testerKarmaClass + '">' + window.escapeHTML(testerKarmaVal) + '</div>' +
                    '</div>' +
                    '<div class="kick-analytics-cell">' +
                        '<div class="kick-analytics-cell-title">' + window.escapeHTML(window.t('kickDetailsRiTitle', {}, lang)) + '</div>' +
                        '<div class="kick-analytics-cell-val ' + testerRiClass + '">' + window.escapeHTML(testerRiVal) + '</div>' +
                    '</div>' +
                '</div>' +
            '</div>' +

            '<!-- Owner Box -->' +
            '<div class="kick-analytics-box">' +
                '<div class="kick-analytics-box-header">' +
                    '<span class="kick-analytics-role">' + window.escapeHTML(window.t('kickDetailsRoleOwner', {}, lang)) + '</span>' +
                    '<span class="kick-analytics-badge ' + ownerBadgeClass + '">' + window.escapeHTML(ownerBadgeText) + '</span>' +
                '</div>' +
                '<div class="kick-analytics-grid">' +
                    '<div class="kick-analytics-cell">' +
                        '<div class="kick-analytics-cell-title">' + window.escapeHTML(window.t('kickDetailsKarmaTitle', {}, lang)) + '</div>' +
                        '<div class="kick-analytics-cell-val ' + ownerKarmaClass + '">' + window.escapeHTML(ownerKarmaVal) + '</div>' +
                    '</div>' +
                    '<div class="kick-analytics-cell">' +
                        '<div class="kick-analytics-cell-title">' + window.escapeHTML(window.t('kickDetailsRiTitle', {}, lang)) + '</div>' +
                        '<div class="kick-analytics-cell-val ' + ownerRiClass + '">' + window.escapeHTML(ownerRiVal) + '</div>' +
                    '</div>' +
                '</div>' +
            '</div>' +
        '</div>';

    if (typeof showCustomAlert === 'function') {
        showCustomAlert(html, { html: true });
    } else {
        alert(statusText);
    }
}

// ── Easter Egg: Grant Tomorrow Triple-Click ──
let _grantTomorrowClickState = {
    count: 0,
    lastClickTime: 0,
    inFlight: false,
};

async function handleGrantTomorrowClick(event, testId) {
    if (event) {
        event.stopPropagation();
        if (event.preventDefault) event.preventDefault();
    }

    const btn = (event && event.currentTarget) || (testId ? document.getElementById(`btn-claim-${testId}`) : null);
    const now = Date.now();
    const currentLang = (typeof lang !== 'undefined' && lang) ? lang : 'ru';

    // 1000ms window between consecutive clicks
    if (now - _grantTomorrowClickState.lastClickTime > 1000) {
        _grantTomorrowClickState.count = 1;
    } else {
        _grantTomorrowClickState.count += 1;
    }
    _grantTomorrowClickState.lastClickTime = now;

    const clickNum = _grantTomorrowClickState.count;

    if (clickNum === 1) {
        // 1st click: light haptic feedback + calm toast
        if (window.tg && window.tg.HapticFeedback && typeof window.tg.HapticFeedback.impactOccurred === 'function') {
            window.tg.HapticFeedback.impactOccurred('light');
        }
        const normalMsg = (typeof window.t === 'function' ? window.t('grantTomorrowNormalToast', {}, currentLang) : null)
            || 'Грант уже заслужен. Забрать его можно действительно завтра ☕';
        if (typeof showToast === 'function') {
            showToast(normalMsg, 3000);
        }
    } else if (clickNum === 2) {
        // 2nd click: medium haptic feedback + micro-animation (shake/nudge), no new toast
        if (window.tg && window.tg.HapticFeedback && typeof window.tg.HapticFeedback.impactOccurred === 'function') {
            window.tg.HapticFeedback.impactOccurred('medium');
        }
        if (btn) {
            btn.classList.remove('is-shaking', 'is-sparkling');
            void btn.offsetWidth; // trigger reflow
            btn.classList.add('is-shaking');
            setTimeout(() => {
                btn.classList.remove('is-shaking');
            }, 360);
        }
    } else if (clickNum >= 3) {
        // 3rd click: success haptic feedback + golden sparkle flash + Easter egg claim
        _grantTomorrowClickState.count = 0; // reset sequence counter

        if (window.tg && window.tg.HapticFeedback && typeof window.tg.HapticFeedback.notificationOccurred === 'function') {
            window.tg.HapticFeedback.notificationOccurred('success');
        }
        if (btn) {
            btn.classList.remove('is-shaking', 'is-sparkling');
            void btn.offsetWidth; // trigger reflow
            btn.classList.add('is-sparkling');
            setTimeout(() => {
                btn.classList.remove('is-sparkling');
            }, 720);
        }

        if (_grantTomorrowClickState.inFlight) return;
        _grantTomorrowClickState.inFlight = true;

        try {
            const initData = (window.tg && window.tg.initData) || '';
            const userId = (window.App && window.App.userId) || window.userId || 0;

            const res = await fetch(API_BASE + '/api/easter-egg/claim', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    easter_egg_code: 'grant_tomorrow_triple_tap',
                    user_id: userId,
                    init_data: initData,
                }),
            });

            const data = await res.json();
            if (data && data.already_claimed) {
                const alreadyMsg = (typeof window.t === 'function' ? window.t('grantTomorrowEasterEggAlreadyClaimedToast', {}, currentLang) : null)
                    || 'Эту пасхалку вы уже нашли ✨';
                if (typeof showToast === 'function') {
                    showToast(alreadyMsg, 3500);
                }
            } else if (data && data.success) {
                const rewardMsg = (typeof window.t === 'function' ? window.t('grantTomorrowEasterEggRewardToast', {}, currentLang) : null)
                    || 'Да, мы проверили — завтра всё ещё завтра 🙂\nНо за вашу дисциплину и упорство — заслуженно +1 к Карме ✨';
                if (typeof showToast === 'function') {
                    showToast(rewardMsg, 5500);
                }

                // Update local karma state if available
                if (typeof window.userKarma === 'number') {
                    window.userKarma = Math.round((window.userKarma + 1.0) * 10) / 10;
                }
                if (window.App && typeof window.App.updateKarmaDisplay === 'function') {
                    window.App.updateKarmaDisplay();
                }
            } else {
                const fallbackMsg = (typeof window.t === 'function' ? window.t('grantTomorrowNormalToast', {}, currentLang) : null)
                    || 'Грант уже заслужен. Забрать его можно действительно завтра ☕';
                if (typeof showToast === 'function') {
                    showToast(fallbackMsg, 3000);
                }
            }
        } catch (e) {
            console.error('Easter egg claim request failed:', e);
            const fallbackMsg = (typeof window.t === 'function' ? window.t('grantTomorrowNormalToast', {}, currentLang) : null)
                || 'Грант уже заслужен. Забрать его можно действительно завтра ☕';
            if (typeof showToast === 'function') {
                showToast(fallbackMsg, 3000);
            }
        } finally {
            _grantTomorrowClickState.inFlight = false;
        }
    }
}

// Expose functions globally
window.showKickPenaltyDetailsModal = showKickPenaltyDetailsModal;
window.openPhaseInfoModal = openPhaseInfoModal;
window.closePhaseInfoModal = closePhaseInfoModal;
window.ppcPhaseModalLeave = ppcPhaseModalLeave;
// Fallback compatibility aliases
window.openProtectionInfoModal = openPhaseInfoModal;
window.closeProtectionInfoModal = closePhaseInfoModal;
window.ppcProtectionModalLeave = ppcPhaseModalLeave;
window.openBufferInfoModal = openPhaseInfoModal;
window.closeBufferInfoModal = closePhaseInfoModal;
window.renderTestAvatarWithPhaseBadge = renderTestAvatarWithPhaseBadge;
window.openBountyInfoModal = openBountyInfoModal;
window.closeBountyInfoModal = closeBountyInfoModal;
window.toggleCheckpointAccordion = toggleCheckpointAccordion;
window.handleGrantTomorrowClick = handleGrantTomorrowClick;

(function initTestsScrollPerf() {
    var scrollEndTimer = null;
    var isTestsScrolling = false;

    function markTestsScrolling() {
        if (!isTabVisible('tests')) return;
        if (!isTestsScrolling) {
            isTestsScrolling = true;
            document.documentElement.classList.add('tests-scrolling');
        }
        clearTimeout(scrollEndTimer);
        scrollEndTimer = setTimeout(function() {
            isTestsScrolling = false;
            document.documentElement.classList.remove('tests-scrolling');
        }, 160);
    }

    window.addEventListener('scroll', markTestsScrolling, { passive: true });
})();

