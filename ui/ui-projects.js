/* Phase 4.3 — ui/ui-projects.js (structural split from ui.js) */

function _isProjectSyncedSafe(project) {
    try {
        if (typeof window.isProjectSynced === 'function') {
            return !!window.isProjectSynced(project);
        }
    } catch (e) {}
    var syncDay = Number(project && project.google_sync_day || 0);
    return Number.isFinite(syncDay) && syncDay >= 1 && !!(project && project.last_sync_date);
}

function extraDaysUnitLabel(days) {
    var n = Math.abs(Number(days || 0));
    if (typeof lang !== 'undefined' && lang === 'ru') {
        var mod100 = n % 100;
        var mod10 = n % 10;
        if (mod100 > 10 && mod100 < 20) return 'дней';
        if (mod10 === 1) return 'день';
        if (mod10 >= 2 && mod10 <= 4) return 'дня';
        return 'дней';
    }
    return n === 1 ? 'day' : 'days';
}

function testerUnitLabel(count) {
    var n = Math.abs(Number(count || 0));
    if (typeof lang !== 'undefined' && lang === 'ru') {
        var mod100 = n % 100;
        var mod10 = n % 10;
        if (mod100 > 10 && mod100 < 20) return 'тестеров';
        if (mod10 === 1) return 'тестер';
        if (mod10 >= 2 && mod10 <= 4) return 'тестера';
        return 'тестеров';
    }
    return n === 1 ? 'tester' : 'testers';
}

function testersWhoCompletedTests(testers) {
    return (Array.isArray(testers) ? testers : []).filter(function (tester) {
        if (!tester || tester.is_left_soft) return false;
        if (tester.is_guest_tester || tester.is_external) return false;
        return Number(tester.testing_days || 0) >= 1 || !!tester.last_check_date;
    });
}

function isVerifiedActiveTester(tester) {
    if (!tester || tester.is_left_soft) return false;
    if (tester.is_guest_tester || tester.is_external) return false;
    if (Number(tester.checkins_count || 0) >= 1) return true;
    if (tester.last_check_date) return true;
    var timeline = String(tester.daily_timeline || '');
    return timeline.indexOf('1') >= 0 || timeline.indexOf('2') >= 0;
}

function firstVerifiedAtFromTester(tester) {
    if (!tester) return '';
    var startRaw = String(tester.start_date || '').slice(0, 10);
    var timeline = String(tester.daily_timeline || '');
    for (var i = 0; i < timeline.length; i += 1) {
        if (timeline.charAt(i) === '1' || timeline.charAt(i) === '2') {
            if (startRaw && typeof parseLocalDateOnly === 'function') {
                var startDt = parseLocalDateOnly(startRaw);
                if (startDt) {
                    var first = new Date(startDt.getTime());
                    first.setDate(first.getDate() + i);
                    var year = first.getFullYear();
                    var month = String(first.getMonth() + 1).padStart(2, '0');
                    var day = String(first.getDate()).padStart(2, '0');
                    return year + '-' + month + '-' + day;
                }
            }
            break;
        }
    }
    var lastCheck = String(tester.last_check_date || '').slice(0, 10);
    if (Number(tester.checkins_count || 0) === 1 && lastCheck) return lastCheck;
    return startRaw || lastCheck || '';
}

function getProjectVerifiedTestersMeta(project) {
    var testers = Array.isArray(project && project.testers) ? project.testers : [];
    var verified = testers.filter(isVerifiedActiveTester);
    var storedCount = Number(project && project.verified_testers_count || 0);
    var verifiedCount = Math.max(verified.length, storedCount);
    var storedAt = project && project.twelve_verified_testers_at ? String(project.twelve_verified_testers_at) : '';
    if (!storedAt && verified.length >= 12) {
        var stamps = verified.map(firstVerifiedAtFromTester).filter(Boolean).sort();
        storedAt = stamps[11] || '';
    }
    var estimatedGoogleDay = 0;
    if (verifiedCount >= 12 && storedAt) {
        var then = new Date(storedAt);
        if (!isNaN(then.getTime())) {
            estimatedGoogleDay = Math.min(14, Math.max(1, Math.floor((Date.now() - then.getTime()) / (1000 * 60 * 60 * 24)) + 1));
        }
    }
    return {
        verifiedCount: verifiedCount,
        twelveVerifiedAt: storedAt || null,
        estimatedGoogleDay: estimatedGoogleDay,
    };
}

window.isVerifiedActiveTester = isVerifiedActiveTester;
window.getProjectVerifiedTestersMeta = getProjectVerifiedTestersMeta;

function testerCompletedDayCount(tester) {
    var days = Number(tester && tester.testing_days || 0);
    if (days >= 1) return days;
    if (!tester || !tester.last_check_date) return 0;
    var today = typeof getLocalDate === 'function' ? getLocalDate() : '';
    return tester.last_check_date === today ? 1 : 2;
}

function projectNeedsConsoleSync(project, options) {
    options = options || {};
    if (_isProjectSyncedSafe(project)) return false;
    var testers = testersWhoCompletedTests(project && project.testers);
    var platformDays = Number(
        options.platformDays != null
            ? options.platformDays
            : (typeof getProjectPlatformDay === 'function' ? getProjectPlatformDay(project && project.created_at) : 0)
    );
    if (testers.length >= 12) {
        var sorted = testers.slice().sort(function (a, b) {
            return testerCompletedDayCount(b) - testerCompletedDayCount(a);
        });
        return testerCompletedDayCount(sorted[11]) >= 2;
    }
    return platformDays >= 7;
}

var GOOGLE_CLOSED_TEST_QUOTA = 12;

function interpolateColor(hex1, hex2, factor) {
    const r1 = parseInt(hex1.slice(1, 3), 16);
    const g1 = parseInt(hex1.slice(3, 5), 16);
    const b1 = parseInt(hex1.slice(5, 7), 16);
    const r2 = parseInt(hex2.slice(1, 3), 16);
    const g2 = parseInt(hex2.slice(3, 5), 16);
    const b2 = parseInt(hex2.slice(5, 7), 16);
    const f = Math.max(0, Math.min(1, factor));
    const r = Math.round(r1 + f * (r2 - r1));
    const g = Math.round(g1 + f * (g2 - g1));
    const b = Math.round(b1 + f * (b2 - b1));
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}

const DAILY_PROGRESS_COLOR_STOPS = [
    { count: 1,  color: '#f97316' }, // 1 test: warm coral/amber alert (start of day)
    { count: 4,  color: '#f59e0b' }, // 4 tests: warming amber
    { count: 7,  color: '#eab308' }, // 7 tests: warm gold / yellow (halfway)
    { count: 9,  color: '#84cc16' }, // 9 tests: lively lime green
    { count: 12, color: '#30d158' }, // 12 tests: base quota reached! Emerald green
    { count: 15, color: '#00c7ff' }, // 15 tests: overachievement! Electric cyan
    { count: 18, color: '#a855f7' }, // 18 tests: overachievement! Luminous violet
    { count: 22, color: '#f43f5e' }  // 22+ tests: cosmic neon fuchsia
];

function getDailyActivityProgressColor(count) {
    const c = Number(count) || 0;
    if (c <= 0) return '#8e8e93';
    const stops = DAILY_PROGRESS_COLOR_STOPS;
    if (c <= stops[0].count) return stops[0].color;
    if (c >= stops[stops.length - 1].count) return stops[stops.length - 1].color;
    for (let i = 0; i < stops.length - 1; i++) {
        const s1 = stops[i];
        const s2 = stops[i + 1];
        if (c >= s1.count && c <= s2.count) {
            const factor = (c - s1.count) / (s2.count - s1.count);
            return interpolateColor(s1.color, s2.color, factor);
        }
    }
    return stops[stops.length - 1].color;
}

function buildDailyProgressGradientStops(countStart, countEnd) {
    if (countStart >= countEnd) {
        const c = getDailyActivityProgressColor(countEnd);
        return `<stop offset="0%" stop-color="${c}" /><stop offset="100%" stop-color="${c}" />`;
    }
    const stops = DAILY_PROGRESS_COLOR_STOPS;
    const startCol = getDailyActivityProgressColor(countStart);
    const endCol = getDailyActivityProgressColor(countEnd);
    let stopsHtml = `<stop offset="0%" stop-color="${startCol}" />`;
    for (let i = 0; i < stops.length; i++) {
        const s = stops[i];
        if (s.count > countStart && s.count < countEnd) {
            const offset = Math.round(((s.count - countStart) / (countEnd - countStart)) * 100);
            stopsHtml += `<stop offset="${offset}%" stop-color="${s.color}" />`;
        }
    }
    stopsHtml += `<stop offset="100%" stop-color="${endCol}" />`;
    return stopsHtml;
}

window.getDailyActivityProgressColor = getDailyActivityProgressColor;

function getProjectDailyProgressMeta(project) {
    const today = typeof getLocalDate === 'function' ? getLocalDate() : new Date().toISOString().slice(0, 10);
    const testers = Array.isArray(project && project.testers) ? project.testers : [];
    let countDone = 0;
    testers.forEach(function (tester) {
        if (tester.is_left_soft) return;
        if (tester.is_guest_tester || tester.is_external) {
            var controlMeta = typeof getExternalTesterControlMeta === 'function'
                ? getExternalTesterControlMeta(tester)
                : { tone: '' };
            if (controlMeta.tone === 'green') countDone += 1;
            return;
        }
        if (tester.last_check_date === today) countDone += 1;
    });

    const presentCount = testers.filter(function (tester) {
        return !tester.is_left_soft;
    }).length;

    const totalTesters = Number(project && project.active_testers_count != null ? project.active_testers_count : presentCount);
    const todayDone = Number(project && project.today_checkins_count != null ? project.today_checkins_count : countDone);

    const baseMax = Math.max(totalTesters, 12);
    // Google Pin angle in degrees (0 to 360)
    const googlePinDeg = (12 / baseMax) * 360;
    // Progress fill angle in degrees (0 to 360)
    const fillProgressDeg = Math.min((todayDone / baseMax) * 360, 360);
    // Team discipline percent (capped at 100%)
    const teamPercent = totalTesters > 0 ? Math.min(Math.round((todayDone / totalTesters) * 100), 100) : 0;

    const uiLang = typeof lang !== 'undefined' ? lang : 'ru';
    const tr = (k, p, def) => (typeof window.t === 'function' ? window.t(k, p || {}, uiLang) : (def || k));

    // Material SVG Icons (13x13 sleek stroke)
    const icons = {
        warning: `<svg class="status-chip__icon" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`,
        time: `<svg class="status-chip__icon" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
        check: `<svg class="status-chip__icon" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`,
        bolt: `<svg class="status-chip__icon" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`
    };

    // Center bottom label
    let centerLabel = tr('dprLabelDailyCheckins', {}, 'Чекины дня');
    if (totalTesters < 12) {
        centerLabel = tr('dprLabelGoogleNorm', {}, 'Норма Google');
    } else if (todayDone > 12) {
        centerLabel = tr('dprLabelOvercharge', {}, 'Overcharge');
    } else if (todayDone === 12) {
        centerLabel = tr('dprLabelPlanClosed', {}, 'План закрыт');
    } else {
        centerLabel = tr('dprLabelDailyCheckins', {}, 'Чекины дня');
    }

    // Subtext below the ring
    let subtext = '';
    if (totalTesters < 12) {
        subtext = tr('dprSubtextDeficit', { done: todayDone, total: totalTesters, percent: teamPercent }, `Протестировали сегодня: ${todayDone} из ${totalTesters} (${teamPercent}%)`);
    } else if (todayDone >= 12) {
        subtext = tr('dprSubtextComplete', { done: todayDone, total: totalTesters, percent: teamPercent }, `Чекины команды: ${todayDone} из ${totalTesters} (${teamPercent}%) • Норма Google закрыта`);
    } else {
        subtext = tr('dprSubtextGathering', { done: todayDone, total: totalTesters, percent: teamPercent }, `Чекины команды: ${todayDone} из ${totalTesters} (${teamPercent}%)`);
    }

    // Status chip badge (Restrained, elegant palette with Material SVG icon)
    let statusChip = { text: '', kind: '', iconHtml: '' };
    if (totalTesters < 12) {
        statusChip = {
            text: tr('dprChipDeficit', { count: 12 - totalTesters }, `Дефицит (-${12 - totalTesters})`),
            kind: 'amber',
            iconHtml: icons.warning
        };
    } else if (todayDone < 12) {
        statusChip = {
            text: tr('dprChipGathering', {}, 'Сбор чекинов'),
            kind: 'sky',
            iconHtml: icons.time
        };
    } else if (todayDone === 12) {
        statusChip = {
            text: tr('dprChipComplete', {}, 'Норма выполнена'),
            kind: 'emerald',
            iconHtml: icons.check
        };
    } else { // todayDone > 12
        statusChip = {
            text: tr('dprChipOver', { count: todayDone - 12 }, `Сверх нормы (+${todayDone - 12})`),
            kind: 'purple',
            iconHtml: icons.bolt
        };
    }

    const isOverachieved = todayDone > 12;
    const peakColor = getDailyActivityProgressColor(todayDone);

    return {
        totalTesters: totalTesters,
        todayDone: todayDone,
        countDone: todayDone,
        presentCount: totalTesters,
        baseMax: baseMax,
        googlePinDeg: googlePinDeg,
        googlePinAngle: googlePinDeg,
        fillProgressDeg: fillProgressDeg,
        progressAngle: fillProgressDeg,
        teamPercent: teamPercent,
        displayPercentage: teamPercent,
        centerLabel: centerLabel,
        subtext: subtext,
        statusChip: statusChip,
        isOverachieved: isOverachieved,
        peakColor: peakColor,
        teamActivityColor: teamPercent >= 100 || todayDone >= 12 ? peakColor : 'rgba(197, 211, 233, 0.60)',
    };
}

function buildProjectDailyProgressRingHtml(project, options) {
    const meta = getProjectDailyProgressMeta(project);
    const appId = Number(project && (project.id || project.app_id) || 0);
    const compactLabel = options && options.compactLabel
        ? (typeof window.t === 'function' ? window.t('pcMetricCheckins', {}, typeof lang !== 'undefined' ? lang : 'ru') : 'тесты')
        : meta.centerLabel;
    const glowId = `dpr-glow-${appId || Math.floor(Math.random() * 10000)}`;

    const totalTesters = meta.totalTesters;
    const todayDone = meta.todayDone;
    const googlePinDeg = meta.googlePinDeg;
    const progressAngle = meta.fillProgressDeg;

    // SVG coordinate math (Center 50, 50, Radius 37.5, Stroke 7.5)
    const cx = 50;
    const cy = 50;
    const r = 37.5;
    const strokeW = 7.5;
    const capR = strokeW / 2; // 3.75

    // 1. Deficit smooth track (if totalTesters < 12)
    let deficitPathHtml = '';
    if (totalTesters < 12) {
        if (totalTesters <= 0) {
            deficitPathHtml = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="${strokeW}" />`;
        } else {
            const startAngle = (totalTesters / 12) * 360;
            // Arc from startAngle to 360 (top)
            const rad1 = (startAngle - 90) * Math.PI / 180;
            const x1 = cx + r * Math.cos(rad1);
            const y1 = cy + r * Math.sin(rad1);
            const x2 = cx;
            const y2 = cy - r; // (50, 12.5)
            const deltaAngle = 360 - startAngle;
            const largeArc = deltaAngle > 180 ? 1 : 0;
            deficitPathHtml = `<path d="M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2}" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="${strokeW}" stroke-linecap="round" />`;
        }
    }

    // 2. Dynamic gradient progress arc
    let progressPathHtml = '';
    let gradientDefsHtml = '';

    if (todayDone > 0 && progressAngle > 0) {
        const uid = 'dpr-g-' + (appId || Math.floor(Math.random() * 10000)) + '-' + Math.floor(Math.random() * 100000);
        const gradId1 = `${uid}-1`;
        const gradId2 = `${uid}-2`;

        const endCount = todayDone;
        const startCount = todayDone > 12 ? Math.max(1, todayDone - 11) : 1;
        const startColor = getDailyActivityProgressColor(startCount);
        const peakColor = meta.peakColor || getDailyActivityProgressColor(endCount);

        if (progressAngle <= 180) {
            // Single segment in right semicircle (0° to progressAngle)
            const radP = (progressAngle - 90) * Math.PI / 180;
            const px = cx + r * Math.cos(radP);
            const py = cy + r * Math.sin(radP);
            const stops1 = buildDailyProgressGradientStops(startCount, endCount);
            gradientDefsHtml = `<linearGradient id="${gradId1}" x1="${cx}" y1="${cy - r}" x2="${px.toFixed(2)}" y2="${py.toFixed(2)}" gradientUnits="userSpaceOnUse">${stops1}</linearGradient>`;
            progressPathHtml = `
                <path d="M ${cx} ${cy - r} A ${r} ${r} 0 0 1 ${px.toFixed(2)} ${py.toFixed(2)}" fill="none" stroke="url(#${gradId1})" stroke-width="${strokeW}" stroke-linecap="butt" />
                <circle cx="${cx}" cy="${cy - r}" r="${capR}" fill="${startColor}" />
                <circle cx="${px.toFixed(2)}" cy="${py.toFixed(2)}" r="${capR}" fill="${peakColor}" />
            `;
        } else {
            // Two segments:
            // Segment 1: from top (50, 12.5) to bottom (50, 87.5) [0° to 180°]
            // Segment 2: from bottom (50, 87.5) to (px, py) [180° to progressAngle]
            const fraction180 = 180 / progressAngle;
            const midCount = startCount + fraction180 * (endCount - startCount);

            const stops1 = buildDailyProgressGradientStops(startCount, midCount);
            const stops2 = buildDailyProgressGradientStops(midCount, endCount);

            const isFullCircle = progressAngle >= 359.5;
            let px = cx;
            let py = cy - r;
            if (!isFullCircle) {
                const radP = (progressAngle - 90) * Math.PI / 180;
                px = cx + r * Math.cos(radP);
                py = cy + r * Math.sin(radP);
            }

            gradientDefsHtml = `
                <linearGradient id="${gradId1}" x1="${cx}" y1="${cy - r}" x2="${cx}" y2="${cy + r}" gradientUnits="userSpaceOnUse">${stops1}</linearGradient>
                <linearGradient id="${gradId2}" x1="${cx}" y1="${cy + r}" x2="${px.toFixed(2)}" y2="${py.toFixed(2)}" gradientUnits="userSpaceOnUse">${stops2}</linearGradient>
            `;

            progressPathHtml = `
                <path d="M ${cx} ${cy - r} A ${r} ${r} 0 0 1 ${cx} ${cy + r}" fill="none" stroke="url(#${gradId1})" stroke-width="${strokeW}" stroke-linecap="butt" />
                <path d="M ${cx} ${cy + r} A ${r} ${r} 0 0 1 ${px.toFixed(2)} ${py.toFixed(2)}" fill="none" stroke="url(#${gradId2})" stroke-width="${strokeW}" stroke-linecap="butt" />
                <circle cx="${cx}" cy="${cy - r}" r="${capR}" fill="${startColor}" />
                ${!isFullCircle ? `<circle cx="${px.toFixed(2)}" cy="${py.toFixed(2)}" r="${capR}" fill="${peakColor}" />` : ''}
            `;
        }
    }

    // 3. Google Pin
    const pinRad = (googlePinDeg - 90) * Math.PI / 180;
    const pinX = cx + r * Math.cos(pinRad);
    const pinY = cy + r * Math.sin(pinRad);
    let pinHtml = '';
    if (todayDone >= 12) {
        pinHtml = `<circle cx="${pinX.toFixed(2)}" cy="${pinY.toFixed(2)}" r="3.5" fill="#30d158" stroke="#16141c" stroke-width="1.5" filter="url(#${glowId})" />`;
    } else {
        pinHtml = `<circle cx="${pinX.toFixed(2)}" cy="${pinY.toFixed(2)}" r="3" fill="#8e8e93" stroke="#16141c" stroke-width="1.5" />`;
    }

    const ringClasses = [
        'pc-ring',
        meta.isOverachieved ? 'is-over' : '',
        todayDone === 12 ? 'is-done' : '',
        todayDone === 0 ? 'is-zero' : '',
    ].filter(Boolean).join(' ');

    const ringSvgHtml = `
        <div class="${ringClasses}" ${options && options.interactive === false ? 'role="img"' : `onclick="openDailyProgressDetailsModal(${appId}, event);" role="button" tabindex="0"`} aria-label="${window.t('dprRingAria', { done: todayDone }, typeof lang !== 'undefined' ? lang : 'ru')}">
            <svg viewBox="0 0 100 100" class="pc-ring__svg" aria-hidden="true">
                <defs>
                    <filter id="${glowId}" x="-50%" y="-50%" width="200%" height="200%">
                        <feDropShadow dx="0" dy="0" stdDeviation="2" flood-color="#30d158" flood-opacity="0.8"/>
                    </filter>
                    ${gradientDefsHtml}
                </defs>
                <!-- Background track -->
                <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#24232c" stroke-width="7.5" />
                <!-- Deficit track (if needed) -->
                ${deficitPathHtml}
                <!-- Progress fill with dynamic gradient -->
                ${progressPathHtml}
                <!-- Google Pin -->
                ${pinHtml}
            </svg>
            <div class="pc-ring__center">
                <span class="pc-ring__count"><span class="pc-ring__done"${options && options.compactLabel ? ` style="color: ${meta.teamActivityColor};"` : ''}>${todayDone}</span>&nbsp;/&nbsp;12</span>
                <span class="pc-ring__label">${compactLabel}</span>
            </div>
        </div>
    `;

    return ringSvgHtml;
}

function buildProjectDailyProgressBlockHtml(project) {
    const meta = getProjectDailyProgressMeta(project);
    const ringHtml = buildProjectDailyProgressRingHtml(project);
    const appId = Number(project && (project.id || project.app_id) || 0);
    return `
        <div class="pc-ring-block" onclick="openDailyProgressDetailsModal(${appId}, event);">
            ${ringHtml}
            <div class="pc-ring-block__info">
                <div class="progress-subtext">
                    ${meta.subtext}
                </div>
            </div>
        </div>
    `;
}

window.getProjectDailyProgressMeta = getProjectDailyProgressMeta;
window.buildProjectDailyProgressRingHtml = buildProjectDailyProgressRingHtml;
window.buildProjectDailyProgressBlockHtml = buildProjectDailyProgressBlockHtml;

function fitClosedTestAttractButton(button) {
    if (!button) return;
    var maxSize = 12;
    var minSize = 9;
    var size = maxSize;
    button.style.setProperty('--pc-cta-size', maxSize + 'px');
    var guard = 0;
    while (size > minSize && button.scrollWidth > button.clientWidth + 1 && guard < 16) {
        size -= 0.5;
        button.style.setProperty('--pc-cta-size', size + 'px');
        guard += 1;
    }
}

window.fitClosedTestAttractButton = fitClosedTestAttractButton;

function getProjectVisibilityMeta(project) {
    var mode = typeof window.getProjectVisibilityMode === 'function'
        ? window.getProjectVisibilityMode(project)
        : ((project && project.is_visible === false) ? 'hidden_manual' : 'public');

    if (mode === 'isolated') {
        return {
            mode: 'isolated',
            label: window.t('visibilityIsolated', {}, lang),
            hint: window.t('visibilityIsolatedHint', {}, lang),
            buttonClass: 'eye-locked',
            buttonIcon: '🔒',
            chipClass: ' accent-red',
        };
    }

    if (mode === 'hidden_manual') {
        return {
            mode: 'hidden_manual',
            label: window.t('visibilityPrivate', {}, lang),
            hint: window.t('inviteLinkAlways', {}, lang),
            buttonClass: 'eye-off',
            buttonIcon: '🙈',
            chipClass: '',
        };
    }

    return {
        mode: 'public',
        label: window.t('visibilityPublic', {}, lang),
        hint: '',
        buttonClass: 'eye-on',
        buttonIcon: '👁️',
        chipClass: ' accent-green',
    };
}

function buildProjectModeChip(project) {
    var mode = project.mode || 'mutual';
    if (mode === 'bounty') {
        return `<button class="meta-chip accent-purple" onclick="void(0)">${window.escapeHTML(t.modeBounty)}</button>`;
    }
    if (mode === 'hybrid') {
        return `<button class="meta-chip accent-orange" onclick="void(0)">${window.escapeHTML(t.modeHybrid)}</button>`;
    }
    return `<button class="meta-chip accent-green" onclick="void(0)">${window.escapeHTML(t.modeMutual)}</button>`;
}

/* Header subtitle under project title (for archive cards or fallback) */
function buildProjectCardSubtitle(project, options) {
    if (!project) return '<div class="card-subtitle notranslate"></div>';
    const packageName = project.package || project.package_name || '';
    if (packageName) {
        return '<div class="card-subtitle notranslate">' + window.escapeHTML(packageName) + '</div>';
    }
    return '<div class="card-subtitle notranslate"></div>';
}

function buildProjectRecruitBreakdownHtml(project) {
    if (!project) return '';
    const uiLang = typeof lang !== 'undefined' ? lang : 'ru';
    const allTesters = Array.isArray(project.testers) ? project.testers : [];
    const regularTesters = allTesters.filter(function (t) {
        return !t.is_guest_tester && !t.is_external && !t.is_left_soft;
    });
    const mutualCount = regularTesters.filter(function (t) {
        return String(t.join_type || 'invite').toLowerCase() !== 'bounty';
    }).length;
    const bountyCount = regularTesters.filter(function (t) {
        return String(t.join_type || '').toLowerCase() === 'bounty';
    }).length;

    const mutualTarget = Number(project.limit_mutual || 0);
    const bountyTarget = Number(project.limit_bounty || 0);
    const mutualFilled = mutualTarget > 0 && mutualCount >= mutualTarget;
    const bountyFilled = bountyTarget > 0 && bountyCount >= bountyTarget;

    const guestTesters = allTesters.filter(function (t) { return !!t.is_guest_tester || !!t.is_external; });
    const guestTesterCount = Math.max(Number(project.guest_testers_count || 0), guestTesters.length);

    const mode = String(project.mode || 'mutual').toLowerCase();
    const parts = [];

    const mutualLabel = window.escapeHTML(window.t('pcRecruitMutualName', {}, uiLang) || 'Взаимка');
    const contractsLabel = window.escapeHTML(window.t('pcRecruitContractsName', {}, uiLang) || 'Контракты');

    if (mode === 'mutual' || mode === 'hybrid') {
        const countStr = mutualTarget > 0 ? `${mutualCount}/${mutualTarget}` : String(mutualCount);
        const checkHtml = mutualFilled ? ' <span class="pc-recruit-chip__check">✓</span>' : '';
        parts.push(
            `<button type="button" class="pc-recruit-chip pc-recruit-chip--mutual${mutualFilled ? ' is-filled' : ''}" onclick="openEditModal(${project.id}, { focusRecruitment: 'mutual' }); event.stopPropagation();">` +
                `<span class="pc-recruit-chip__label">${mutualLabel}</span> ` +
                `<span class="pc-recruit-chip__count">${countStr}</span>${checkHtml}` +
            `</button>`
        );
    }

    if (mode === 'bounty' || mode === 'hybrid') {
        const countStr = bountyTarget > 0 ? `${bountyCount}/${bountyTarget}` : String(bountyCount);
        const checkHtml = bountyFilled ? ' <span class="pc-recruit-chip__check">✓</span>' : '';
        parts.push(
            `<button type="button" class="pc-recruit-chip pc-recruit-chip--bounty${bountyFilled ? ' is-filled' : ''}" onclick="openEditModal(${project.id}, { focusRecruitment: 'bounty' }); event.stopPropagation();">` +
                `<span class="pc-recruit-chip__label">${contractsLabel}</span> ` +
                `<span class="pc-recruit-chip__count">${countStr}</span>${checkHtml}` +
            `</button>`
        );
    }

    if (parts.length === 0) {
        parts.push(
            `<button type="button" class="pc-recruit-chip pc-recruit-chip--mutual" onclick="openEditModal(${project.id}, { focusRecruitment: 'mutual' }); event.stopPropagation();">` +
                `<span class="pc-recruit-chip__label">${mutualLabel}</span> ` +
                `<span class="pc-recruit-chip__count">${mutualCount}</span>` +
            `</button>`
        );
    }

    let guestHtml = '';
    if (guestTesterCount > 0) {
        const guestLabel = uiLang === 'ru' ? 'Гости' : 'Guests';
        const guestTooltip = uiLang === 'ru'
            ? `Гостевые тестеры: ${guestTesterCount}. Нажмите для перехода на витрину в раздел «Гостевые проекты»`
            : `Guest testers: ${guestTesterCount}. Click to open Guest Projects on the marketplace`;
        guestHtml =
            '<div class="pc-recruit-guest">' +
                '<button type="button" class="pc-recruit-chip pc-recruit-chip--guest is-guest" onclick="if (typeof openGuestProjectsTesterSearch === \'function\') { openGuestProjectsTesterSearch(' + project.id + '); } else if (window.openGuestProjectsTesterSearch) { window.openGuestProjectsTesterSearch(' + project.id + '); } event.stopPropagation();" title="' + window.escapeHTML(guestTooltip) + '">' +
                    '<span class="pc-recruit-chip__label">👽 ' + guestLabel + '</span> ' +
                    '<span class="pc-recruit-chip__count">' + guestTesterCount + '</span>' +
                '</button>' +
            '</div>';
    }

    const attractTitle = window.escapeHTML(window.t('pcInviteTesters', {}, uiLang) || (uiLang === 'ru' ? 'Привлечь тестеров' : 'Attract testers'));
    const addButtonHtml = '<button type="button" class="pc-recruit-add" onclick="event.stopPropagation(); openAttractTestersSheet(' + project.id + ');" title="' + attractTitle + '" aria-label="' + attractTitle + '">+</button>';
    return addButtonHtml + '<div class="pc-recruit-primary">' + parts.join('') + '</div>' + guestHtml;
}
window.buildProjectRecruitBreakdownHtml = buildProjectRecruitBreakdownHtml;

function toggleProjectRecruitDetails(projectId, event) {
    if (event) {
        event.preventDefault();
        event.stopPropagation();
    }
    const safeId = Number(projectId || 0);
    if (safeId <= 0) return;
    const gridEl = document.getElementById('project-metrics-' + safeId);
    if (!gridEl) return;
    const isExpanded = gridEl.classList.toggle('is-recruit-expanded');
    try {
        localStorage.setItem('project_recruit_expanded_' + safeId, isExpanded ? 'true' : 'false');
    } catch (e) {}
    const uiLang = typeof lang !== 'undefined' ? lang : 'ru';
    const toggleTitle = uiLang === 'ru'
        ? (isExpanded ? 'Свернуть структуру набора' : 'Развернуть структуру набора')
        : (isExpanded ? 'Collapse recruitment breakdown' : 'Expand recruitment breakdown');
    gridEl.querySelectorAll('.pc-recruit-toggle-btn, .pc-metric-card--testers .pc-metric-num-btn').forEach(function (btn) {
        btn.setAttribute('aria-expanded', isExpanded ? 'true' : 'false');
        btn.title = toggleTitle;
        if (btn.classList.contains('pc-metric-num-btn')) {
            btn.setAttribute('aria-label', toggleTitle);
        }
    });
    if (window.tg && window.tg.HapticFeedback) {
        window.tg.HapticFeedback.impactOccurred('light');
    }
}
window.toggleProjectRecruitDetails = toggleProjectRecruitDetails;

/* Feature chips row (formerly under title, now placed in pc-action-footer): reviews toggle, email, screenshot boost, lang, android, guest. */
function buildProjectCardFeatureChips(project, options) {
    options = options || {};
    if (!project) return [];
    const interactive = options.interactive !== false;
    const isEmail = String(project.test_mode || 'google_group') === 'email_list';
    const reviewsOn = project.request_reviews !== false;
    const minAndroid = (typeof normalizeMinAndroidVersion === 'function')
        ? normalizeMinAndroidVersion(project.min_android_version)
        : Number(project.min_android_version || 0);
    const chips = [];

    const screenshotBoost = project.screenshot_boost_campaign;
    if (screenshotBoost) {
        const reward = Math.max(0, Number(screenshotBoost.reward_bust || 0));
        const pool = Math.max(0, Number(screenshotBoost.pool_remaining || 0));
        const boostOn = screenshotBoost.enabled === true;
        // A chip promises a real bonus only while the campaign can still fund
        // at least one payout. Paused and depleted pools remain configurable,
        // but do not compete with active project modes on the card.
        if (boostOn && pool >= reward && reward > 0) {
            const boostLabel = window.t('screenshotBoostChip', {}, lang);
            const boostClass = 'pc-subtitle-chip pc-subtitle-chip--screenshot-boost is-on';
            chips.push(
                (interactive
                    ? '<button type="button" class="' + boostClass + '" onclick="openScreenshotBoostInfo(' + Number(project.id || project.app_id || 0) + ', event)">'
                    : '<span class="' + boostClass + '">') +
                    window.escapeHTML(boostLabel) +
                (interactive ? '</button>' : '</span>')
            );
        }
    }

    const reviewsLabel = window.escapeHTML(window.t('pcCardReviewsLabel', {}, lang) || 'Отзывы Google');
    const reviewsState = window.escapeHTML(
        reviewsOn
            ? (window.t('pcCardReviewsOn', {}, lang) || 'вкл')
            : (window.t('pcCardReviewsOff', {}, lang) || 'откл')
    );
    const reviewsStateHtml = '<span class="pc-subtitle-chip__state' +
        (reviewsOn ? ' is-on' : ' is-off') + '">' +
        reviewsState +
    '</span>';
    const reviewsChipClass = 'pc-subtitle-chip pc-subtitle-chip--reviews' +
        (reviewsOn ? ' is-on' : ' is-off');
    chips.push(
        (interactive
            ? '<button type="button" class="' + reviewsChipClass + '" onclick="toggleProjectRequestReviews(' + Number(project.id || project.app_id || 0) + ', event)">'
            : '<span class="' + reviewsChipClass + '">') +
            '<span class="pc-subtitle-chip__label">' + reviewsLabel + ':</span> ' +
            reviewsStateHtml +
        (interactive ? '</button>' : '</span>')
    );

    if (isEmail) {
        chips.push(
            '<span class="pc-subtitle-chip pc-subtitle-chip--email">' +
                window.escapeHTML(window.t('emailTestModeChip', {}, lang) || 'Email') +
            '</span>'
        );
    }

    if (project.target_lang && String(project.target_lang).toUpperCase() !== 'ALL') {
        const langCode = String(project.target_lang).toUpperCase();
        const langFlag = langCode === 'RU' ? '🇷🇺' : (langCode === 'EN' ? '🇬🇧' : langCode);
        const langToast = (typeof getProjectLanguageToast === 'function')
            ? getProjectLanguageToast(langCode)
            : (langCode === 'RU' ? 'Целевой язык: Русский' : (langCode === 'EN' ? 'Target language: English' : ('Язык: ' + langCode)));
        chips.push(
            (interactive
                ? '<button type="button" class="pc-subtitle-chip pc-subtitle-chip--lang" onclick="event.stopPropagation(); if (typeof showToast === \'function\') showToast(\'' + escapeInlineJsString(langToast) + '\');" title="' + window.escapeHTML(langToast) + '">'
                : '<span class="pc-subtitle-chip pc-subtitle-chip--lang">') +
                langFlag +
            (interactive ? '</button>' : '</span>')
        );
    }

    if (minAndroid > 0) {
        const androidSvg = '<svg class="android-chip-icon" viewBox="0 0 24 24" width="11" height="11" fill="currentColor" aria-hidden="true" style="display:inline-block; vertical-align:-1px; margin-right:3px;"><path d="M17.523 15.341a1 1 0 0 1 0-1.999 1 1 0 0 1 0 2m-11.046 0a1 1 0 0 1 0-2 1 1 0 0 1 0 2m11.405-6.02 1.997-3.46a.416.416 0 0 0-.152-.567.416.416 0 0 0-.568.152L17.137 8.95c-1.547-.706-3.284-1.1-5.137-1.1s-3.59.394-5.137 1.1L4.841 5.447a.416.416 0 0 0-.568-.152.416.416 0 0 0-.152.567l1.997 3.46C2.688 11.186.343 14.658 0 18.76h24c-.344-4.102-2.69-7.574-6.119-9.44"/></svg>';
        chips.push(
            '<span class="pc-subtitle-chip pc-subtitle-chip--android" title="Android ' + minAndroid + '+">' +
                androidSvg + minAndroid + '+' +
            '</span>'
        );
    }

    return chips;
}

async function toggleProjectRequestReviews(appId, event) {
    if (window.ProjectParameters) return window.ProjectParameters.toggleReviews(appId, event);
    if (event) {
        event.preventDefault();
        event.stopPropagation();
    }
    const safeId = Number(appId || 0);
    if (safeId <= 0) return;
    const project = (typeof myProjects !== 'undefined' ? myProjects : []).find(function (item) {
        return Number(item && (item.id || item.app_id)) === safeId;
    });
    if (!project) return;
    const nextEnabled = project.request_reviews === false;
    const prevEnabled = project.request_reviews !== false;
    project.request_reviews = nextEnabled;
    if (typeof renderProjects === 'function') renderProjects(true);
    if (window.tg && window.tg.HapticFeedback) window.tg.HapticFeedback.selectionChanged();

    try {
        const apiBase = (window.App && window.App.API_BASE) || window.API_BASE || '';
        const initData = (typeof getTelegramInitDataRaw === 'function')
            ? getTelegramInitDataRaw()
            : ((window.tg && window.tg.initData) || '');
        const response = await fetch(String(apiBase).replace(/\/+$/, '') + '/projects/' + safeId, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                request_reviews: nextEnabled,
                init_data: initData,
            }),
        });
        const payload = await response.json().catch(function () { return {}; });
        if (!response.ok || payload.status !== 'success') {
            throw new Error((payload && (payload.code || payload.message)) || 'request_reviews_save_failed');
        }
        if (typeof setProjectsCache === 'function' && typeof myProjects !== 'undefined') {
            setProjectsCache({
                projects: myProjects,
                visibilityStats: typeof visibilityStats !== 'undefined' ? visibilityStats : null,
                ts: Date.now(),
            });
        }
    } catch (err) {
        project.request_reviews = prevEnabled;
        if (typeof renderProjects === 'function') renderProjects(true);
        if (typeof showToast === 'function') {
            showToast(window.t('pcCardReviewsSaveError', {}, lang) || 'Не удалось сохранить настройку отзывов');
        }
    }
}
window.toggleProjectRequestReviews = toggleProjectRequestReviews;

var _screenshotBoostModalAppId = 0;
var _screenshotBoostModalBalance = 0;
var _screenshotBoostSettingsLoaded = false;

function screenshotBoostCameraIconHtml(className, size) {
    var px = Math.max(12, Number(size || 12));
    return '<svg class="' + window.escapeHTML(className || '') + '" viewBox="0 0 24 24" width="' + px + '" height="' + px + '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h4l2-3h4l2 3h4v13H4z"/><circle cx="12" cy="13" r="4"/></svg>';
}

function getScreenshotBoostProject(appId) {
    return (typeof myProjects !== 'undefined' && Array.isArray(myProjects) ? myProjects : []).find(function(item) {
        return Number(item && (item.id || item.app_id) || 0) === Number(appId || 0);
    }) || null;
}

function normalizeScreenshotBoostCampaign(campaign, appId, runIteration) {
    campaign = campaign && typeof campaign === 'object' ? campaign : {};
    return {
        id: Number(campaign.id || 0),
        app_id: Number(campaign.app_id || appId || 0),
        run_iteration: Math.max(1, Number(campaign.run_iteration || runIteration || 1)),
        reward_bust: Math.max(1, Number(campaign.reward_bust || 2)),
        pool_remaining: Math.max(0, Number(campaign.pool_remaining || 0)),
        funded_total: Math.max(0, Number(campaign.funded_total || 0)),
        paid_total: Math.max(0, Number(campaign.paid_total || 0)),
        returned_total: Math.max(0, Number(campaign.returned_total || 0)),
        reward_control_days: campaign.reward_control_days === true,
        reward_protection_days: campaign.reward_protection_days === true,
        allow_wallet_spending: campaign.allow_wallet_spending === true,
        enabled: campaign.enabled === true,
    };
}

function closeScreenshotBoostModal(event) {
    var modal = document.getElementById('screenshot-boost-modal');
    if (!modal) return;
    if (event && event.target !== modal) return;
    modal.classList.remove('active');
    var sheet = modal.querySelector('.screenshot-boost-sheet');
    if (sheet) {
        sheet.style.height = '';
        sheet.style.maxHeight = '';
        delete sheet.dataset.returnHeightLocked;
    }
    window.setTimeout(function() {
        var body = document.getElementById('screenshot-boost-modal-body');
        if (body && !modal.classList.contains('active')) body.innerHTML = '';
    }, 220);
}

function getScreenshotBoostDraftPool() {
    var poolNode = document.getElementById('screenshot-boost-pool');
    return Math.max(0, Math.round(Number(poolNode && poolNode.value || 0) || 0));
}

function getScreenshotBoostSavedPool() {
    var settings = document.getElementById('screenshot-boost-settings');
    if (settings && settings.dataset.savedPool != null) {
        return Math.max(0, Number(settings.dataset.savedPool || 0));
    }
    var project = getScreenshotBoostProject(_screenshotBoostModalAppId);
    return Math.max(0, Number(project && project.screenshot_boost_campaign && project.screenshot_boost_campaign.pool_remaining || 0));
}

function renderScreenshotBoostSettings(project, campaign, balanceBust) {
    var body = document.getElementById('screenshot-boost-modal-body');
    if (!body || !project) return;
    campaign = normalizeScreenshotBoostCampaign(campaign, project.id || project.app_id, project.run_iteration);
    var protectionDays = Math.max(0, Number(project.purchased_protection_days || project.paid_protection_days || 0));
    var hasProtectionDays = protectionDays > 0;
    var isLiveReportBudget = project.phase === 'live';
    var safeName = window.escapeHTML(project.name || window.t('unknownLabel', {}, lang) || 'Project');
    body.innerHTML = `
        <div class="screenshot-boost-sheet__handle" aria-hidden="true"></div>
        <div class="screenshot-boost-sheet__head">
            <div class="screenshot-boost-sheet__icon" aria-hidden="true">${screenshotBoostCameraIconHtml('screenshot-boost-sheet__camera', 22)}</div>
            <div class="screenshot-boost-sheet__heading">
                <h3>${window.escapeHTML(window.t('screenshotBoostSettingsTitle', {}, lang))}</h3>
                <p class="notranslate">${safeName}</p>
            </div>
        </div>
        <p class="screenshot-boost-sheet__intro">${window.escapeHTML(window.t('screenshotBoostSettingsIntro', {}, lang))}</p>
        <label class="screenshot-boost-switch-row">
            <span>
                <strong>${window.escapeHTML(window.t('screenshotBoostEnabledLabel', {}, lang))}</strong>
                <small id="screenshot-boost-switch-hint">${window.escapeHTML(window.t(campaign.enabled ? 'screenshotBoostQuickOn' : 'screenshotBoostQuickOff', {
                    amount: formatScreenshotBoostAmount(campaign.reward_bust),
                    pool: formatScreenshotBoostAmount(campaign.pool_remaining),
                }, lang))}</small>
            </span>
            <input id="screenshot-boost-enabled" type="checkbox" ${campaign.enabled ? 'checked' : ''} onchange="syncScreenshotBoostSettingsToggle()">
            <span class="screenshot-boost-switch" aria-hidden="true"></span>
        </label>
        <p id="screenshot-boost-pause-banner" class="screenshot-boost-pause-banner" hidden></p>
        <div id="screenshot-boost-settings-wrap" class="screenshot-boost-settings-wrap">
            <div id="screenshot-boost-settings" class="screenshot-boost-settings" data-saved-pool="${Math.round(campaign.pool_remaining)}">
                <div class="screenshot-boost-fields">
                    <div class="screenshot-boost-field">
                        <label for="screenshot-boost-reward">${window.escapeHTML(window.t('screenshotBoostRewardLabel', {}, lang))}</label>
                        <div class="screenshot-boost-stepper">
                            <button type="button" onclick="changeScreenshotBoostAmount('reward', -1)" aria-label="${window.escapeHTML(window.t('screenshotBoostDecrease', {}, lang))}">−</button>
                            <div class="screenshot-boost-input-wrap"><input id="screenshot-boost-reward" type="number" inputmode="numeric" min="1" max="100000" step="1" value="${Math.round(campaign.reward_bust)}" oninput="syncScreenshotBoostBudgetPreview()"><b>$BUST</b></div>
                            <button type="button" onclick="changeScreenshotBoostAmount('reward', 1)" aria-label="${window.escapeHTML(window.t('screenshotBoostIncrease', {}, lang))}">+</button>
                        </div>
                    </div>
                    <div class="screenshot-boost-field screenshot-boost-field--pool">
                        <label for="screenshot-boost-pool">${window.escapeHTML(window.t('screenshotBoostPoolLabel', {}, lang))}</label>
                        <div class="screenshot-boost-stepper">
                            <button type="button" onclick="changeScreenshotBoostAmount('pool', -10)" aria-label="${window.escapeHTML(window.t('screenshotBoostDecrease', {}, lang))}">−</button>
                            <div class="screenshot-boost-input-wrap"><input id="screenshot-boost-pool" type="number" inputmode="numeric" min="0" step="1" value="${Math.round(campaign.pool_remaining)}" oninput="syncScreenshotBoostBudgetPreview()"><b>$BUST</b></div>
                            <button type="button" onclick="changeScreenshotBoostAmount('pool', 10)" aria-label="${window.escapeHTML(window.t('screenshotBoostIncrease', {}, lang))}">+</button>
                        </div>
                        <button type="button" id="screenshot-boost-return-inline" class="screenshot-boost-return-inline" hidden onclick="returnScreenshotBoostPool()">${window.escapeHTML(window.t('screenshotBoostReturnToBalance', {}, lang))}</button>
                    </div>
                </div>
                <p id="screenshot-boost-budget-preview" class="screenshot-boost-budget-preview" aria-live="polite"></p>
                <label class="screenshot-boost-control-row">
                    <input id="screenshot-boost-control-days" type="checkbox" ${!isLiveReportBudget && campaign.reward_control_days ? 'checked' : ''} ${isLiveReportBudget ? 'disabled' : ''}>
                    <span class="screenshot-boost-control-check" aria-hidden="true"></span>
                    <span>
                        <strong>${window.escapeHTML(window.t('screenshotBoostControlLabel', {}, lang))}</strong>
                        <small>${window.escapeHTML(window.t(isLiveReportBudget ? 'lcOptionalReportsOnly' : 'screenshotBoostControlHint', {}, lang))}</small>
                        <small class="screenshot-boost-control-note">${window.escapeHTML(window.t('screenshotBoostControlNote', {}, lang))}</small>
                    </span>
                </label>
                <div class="screenshot-boost-control-row screenshot-boost-protection-row${hasProtectionDays ? '' : ' is-disabled'}">
                    <label class="screenshot-boost-protection-choice">
                        <input id="screenshot-boost-protection-days" type="checkbox" ${campaign.reward_protection_days && hasProtectionDays ? 'checked' : ''} ${hasProtectionDays ? '' : 'disabled'}>
                        <span class="screenshot-boost-control-check" aria-hidden="true"></span>
                        <span>
                            <strong>${window.escapeHTML(window.t('screenshotBoostProtectionLabel', {}, lang))}</strong>
                            <small>${window.escapeHTML(window.t(hasProtectionDays ? 'screenshotBoostProtectionHint' : 'screenshotBoostProtectionUnavailable', { count: protectionDays }, lang))}</small>
                        </span>
                    </label>
                    <button type="button" class="screenshot-boost-protection-info" aria-expanded="false" aria-controls="screenshot-boost-protection-info-panel" aria-label="${window.escapeHTML(window.t('screenshotBoostProtectionInfoAria', {}, lang))}" onclick="toggleScreenshotBoostProtectionInfo(this)">i</button>
                </div>
                <div id="screenshot-boost-protection-info-panel" class="screenshot-boost-protection-info-panel" hidden>
                    <strong>${window.escapeHTML(window.t('screenshotBoostProtectionInfoTitle', {}, lang))}</strong>
                    <p>${window.escapeHTML(window.t('screenshotBoostProtectionInfoText', {}, lang))}</p>
                </div>
                <label class="screenshot-boost-control-row screenshot-boost-wallet-row">
                    <input id="screenshot-boost-allow-wallet" type="checkbox" ${campaign.allow_wallet_spending ? 'checked' : ''} onchange="syncScreenshotBoostBudgetPreview()">
                    <span class="screenshot-boost-control-check" aria-hidden="true"></span>
                    <span>
                        <strong>${window.escapeHTML(window.t('screenshotBoostAllowWalletLabel', {}, lang))}</strong>
                        <small>${window.escapeHTML(window.t('screenshotBoostAllowWalletHint', {}, lang))}</small>
                    </span>
                </label>
                <div class="screenshot-boost-balance" id="screenshot-boost-balance">
                    <span id="screenshot-boost-balance-available">${window.escapeHTML(window.t('screenshotBoostBalanceAvailable', { amount: formatScreenshotBoostAmount(balanceBust) }, lang))}</span>
                    <span id="screenshot-boost-balance-reserved">${window.escapeHTML(window.t('screenshotBoostPoolReserved', { amount: formatScreenshotBoostAmount(campaign.pool_remaining) }, lang))}</span>
                </div>
                <p class="screenshot-boost-sheet__hint">${window.escapeHTML(window.t('screenshotBoostPoolHint', {}, lang))}</p>
            </div>
            <button type="button" id="screenshot-boost-settings-unlock" class="screenshot-boost-settings__unlock" hidden onclick="enableScreenshotBoostSettings(event)" aria-label="${window.escapeHTML(window.t('screenshotBoostUnlockSettingsAria', {}, lang))}"></button>
        </div>
        <div id="screenshot-boost-settings-error" class="screenshot-boost-settings-error" hidden></div>
        <div class="screenshot-boost-sheet__actions screenshot-boost-sheet__actions--single">
            <button id="screenshot-boost-save" type="button" class="btn btn-primary" onclick="saveScreenshotBoostSettings()">${window.escapeHTML(window.t('screenshotBoostSave', {}, lang))}</button>
            <button type="button" id="screenshot-boost-refund-link" class="screenshot-boost-refund-link" hidden onclick="returnScreenshotBoostPool()"></button>
        </div>
    `;
    syncScreenshotBoostSettingsToggle();
    if (isLiveReportBudget) document.getElementById('screenshot-boost-control-days').disabled = true;
    syncScreenshotBoostBudgetPreview();
}

function toggleScreenshotBoostProtectionInfo(button) {
    var panel = document.getElementById('screenshot-boost-protection-info-panel');
    if (!panel) return;
    var open = panel.hidden;
    panel.hidden = !open;
    if (button) button.setAttribute('aria-expanded', String(open));
}

function changeScreenshotBoostAmount(field, delta) {
    var input = document.getElementById('screenshot-boost-' + field);
    if (!input) return;
    var minimum = Number(input.min || 0);
    var maximum = input.max ? Number(input.max) : Number.MAX_SAFE_INTEGER;
    input.value = Math.min(maximum, Math.max(minimum, Math.round(Number(input.value) || 0) + delta));
    input.dispatchEvent(new Event('input', { bubbles: true }));
}

function syncScreenshotBoostBudgetPreview() {
    var reward = document.getElementById('screenshot-boost-reward');
    var preview = document.getElementById('screenshot-boost-budget-preview');
    var draftPool = getScreenshotBoostDraftPool();
    var savedPool = getScreenshotBoostSavedPool();
    if (reward && preview) {
        var rewardVal = Number(reward.value) > 0 ? Number(reward.value) : 0;
        var count = rewardVal > 0 ? Math.floor(draftPool / rewardVal) : 0;
        var walletNode = document.getElementById('screenshot-boost-allow-wallet');
        var walletActive = !!(walletNode && walletNode.checked);
        var walletBadgeHtml = '';
        if (walletActive && rewardVal > 0) {
            // available wallet balance = general balance minus what the draft pool already reserved
            var walletAvailable = Math.max(0, _screenshotBoostModalBalance + savedPool - draftPool);
            var walletCount = Math.floor(walletAvailable / rewardVal);
            if (walletCount > 0) {
                var prefix = count > 0 ? '+' : '';
                walletBadgeHtml = ' <span class="screenshot-boost-wallet-badge">' + prefix + walletCount + '</span>';
            }
        }
        // Use innerHTML to embed the badge (all text parts are plain strings — no user data)
        var previewText = window.t('screenshotBoostBudgetPreview', { count: count }, lang);
        // Insert badge between count and the rest of the string
        // Format is "...{count}..." — we inject the badge right after the count number
        var safeText = previewText.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
        if (walletBadgeHtml) {
            // find the count digits in the translated string and inject badge after them
            var countStr = String(count);
            var idx = safeText.indexOf(countStr);
            if (idx !== -1) {
                safeText = safeText.slice(0, idx + countStr.length) + walletBadgeHtml + safeText.slice(idx + countStr.length);
            } else {
                safeText = safeText + walletBadgeHtml;
            }
        }
        preview.innerHTML = safeText;
    }
    var availableNode = document.getElementById('screenshot-boost-balance-available');
    var reservedNode = document.getElementById('screenshot-boost-balance-reserved');
    if (availableNode) {
        availableNode.textContent = window.t('screenshotBoostBalanceAvailable', {
            amount: formatScreenshotBoostAmount(_screenshotBoostModalBalance + savedPool - draftPool),
        }, lang);
    }
    if (reservedNode) {
        reservedNode.textContent = window.t('screenshotBoostPoolReserved', {
            amount: formatScreenshotBoostAmount(draftPool),
        }, lang);
    }
    syncScreenshotBoostSettingsToggle();
}

function enableScreenshotBoostSettings(event) {
    if (event) {
        event.preventDefault();
        event.stopPropagation();
    }
    var enabled = document.getElementById('screenshot-boost-enabled');
    if (!enabled || enabled.disabled) return;
    enabled.checked = true;
    syncScreenshotBoostSettingsToggle();
    if (window.tg && window.tg.HapticFeedback) window.tg.HapticFeedback.selectionChanged();
}

function syncScreenshotBoostSettingsToggle() {
    var enabled = document.getElementById('screenshot-boost-enabled');
    var saveButton = document.getElementById('screenshot-boost-save');
    var refundLink = document.getElementById('screenshot-boost-refund-link');
    var returnInline = document.getElementById('screenshot-boost-return-inline');
    var settings = document.getElementById('screenshot-boost-settings');
    var wrap = document.getElementById('screenshot-boost-settings-wrap');
    var unlock = document.getElementById('screenshot-boost-settings-unlock');
    var banner = document.getElementById('screenshot-boost-pause-banner');
    var hint = document.getElementById('screenshot-boost-switch-hint');
    var sheet = document.querySelector('#screenshot-boost-modal .screenshot-boost-sheet');
    var isOn = !!(enabled && enabled.checked);
    var draftPool = getScreenshotBoostDraftPool();
    var savedPool = getScreenshotBoostSavedPool();
    var canPause = !isOn && savedPool > 0;
    if (sheet) sheet.classList.toggle('is-enabled', isOn);
    if (settings) settings.classList.toggle('is-disabled', !isOn);
    if (wrap) wrap.classList.toggle('is-locked', !isOn);
    if (unlock) {
        unlock.hidden = isOn;
        unlock.disabled = !_screenshotBoostSettingsLoaded || (enabled && enabled.disabled);
    }
    if (banner) {
        banner.hidden = !canPause;
        if (canPause) {
            banner.textContent = window.t('screenshotBoostPauseBanner', {
                amount: formatScreenshotBoostAmount(savedPool),
            }, lang);
        }
    }
    if (hint) {
        var rewardNode = document.getElementById('screenshot-boost-reward');
        hint.textContent = window.t(isOn ? 'screenshotBoostQuickOn' : 'screenshotBoostQuickOff', {
            amount: formatScreenshotBoostAmount(Number(rewardNode && rewardNode.value || 0)),
            pool: formatScreenshotBoostAmount(draftPool),
        }, lang);
    }
    if (returnInline) {
        returnInline.hidden = !isOn || draftPool <= 0;
        returnInline.disabled = !_screenshotBoostSettingsLoaded;
    }
    if (refundLink) {
        refundLink.hidden = !canPause;
        refundLink.disabled = !_screenshotBoostSettingsLoaded;
        if (canPause) {
            refundLink.textContent = window.t('screenshotBoostDisableAndRefund', {
                amount: formatScreenshotBoostAmount(savedPool),
            }, lang);
        }
    }
    if (saveButton) {
        saveButton.disabled = !_screenshotBoostSettingsLoaded;
        if (isOn) {
            saveButton.textContent = draftPool > 0
                ? window.t('screenshotBoostSavePool', { amount: formatScreenshotBoostAmount(draftPool) }, lang)
                : window.t('screenshotBoostSaveActivate', {}, lang);
        } else if (canPause) {
            saveButton.textContent = window.t('screenshotBoostPauseKeepReserve', {}, lang);
        } else {
            saveButton.textContent = window.t('screenshotBoostSaveChanges', {}, lang);
        }
    }
    // sync wallet highlight whenever main toggle runs
    syncScreenshotBoostWalletToggle();
    var currentProject = getScreenshotBoostProject(_screenshotBoostModalAppId);
    if (currentProject && currentProject.phase === 'live') {
        var controlDays = document.getElementById('screenshot-boost-control-days');
        if (controlDays) { controlDays.checked = false; controlDays.disabled = true; }
    }
}

function syncScreenshotBoostWalletToggle() {
    var walletNode = document.getElementById('screenshot-boost-allow-wallet');
    var balanceBlock = document.getElementById('screenshot-boost-balance');
    if (!balanceBlock) return;
    var active = !!(walletNode && walletNode.checked);
    balanceBlock.classList.toggle('is-wallet-active', active);
}

async function openScreenshotBoostSettings(appId, event) {
    if (event) {
        event.preventDefault();
        event.stopPropagation();
    }
    var project = getScreenshotBoostProject(appId);
    var modal = document.getElementById('screenshot-boost-modal');
    var body = document.getElementById('screenshot-boost-modal-body');
    if (!project || !modal || !body) return;
    _screenshotBoostModalAppId = Number(appId || 0);
    _screenshotBoostSettingsLoaded = false;
    _screenshotBoostModalBalance = Number(visibilityStats && visibilityStats.balance_bust || 0);
    renderScreenshotBoostSettings(project, project.screenshot_boost_campaign, _screenshotBoostModalBalance);
    body.querySelectorAll('input, .screenshot-boost-stepper button, #screenshot-boost-save, #screenshot-boost-return-inline, #screenshot-boost-refund-link, #screenshot-boost-settings-unlock').forEach(function(node) {
        node.disabled = true;
    });
    modal.classList.add('active');
    if (window.tg && window.tg.HapticFeedback) window.tg.HapticFeedback.impactOccurred('light');
    try {
        var initData = typeof getTelegramInitDataRaw === 'function' ? getTelegramInitDataRaw() : ((window.tg && window.tg.initData) || '');
        var response = await fetch(API_BASE + '/projects/' + _screenshotBoostModalAppId + '/screenshot-boost?init_data=' + encodeURIComponent(initData));
        var payload = await response.json().catch(function() { return {}; });
        if (!response.ok || payload.status !== 'success') throw new Error(payload.code || payload.error || 'load_failed');
        if (_screenshotBoostModalAppId !== Number(appId || 0) || !modal.classList.contains('active')) return;
        _screenshotBoostModalBalance = Number(payload.balance_bust || 0);
        if (payload.purchased_protection_days != null) {
            project.purchased_protection_days = Math.max(0, Number(payload.purchased_protection_days || 0));
        }
        project.screenshot_boost_campaign = normalizeScreenshotBoostCampaign(payload.campaign, project.id, project.run_iteration);
        if (window.ProjectParameters) window.ProjectParameters.recordSaved(project, 'screenshot_boost_campaign');
        _screenshotBoostSettingsLoaded = true;
        renderScreenshotBoostSettings(project, project.screenshot_boost_campaign, _screenshotBoostModalBalance);
    } catch (error) {
        if (_screenshotBoostModalAppId !== Number(appId || 0) || !modal.classList.contains('active')) return;
        var errorNode = document.getElementById('screenshot-boost-settings-error');
        if (errorNode) {
            errorNode.hidden = false;
            errorNode.textContent = window.t('screenshotBoostLoadError', {}, lang);
        }
    }
}

function openScreenshotBoostInfo(appId, event) {
    if (event) {
        event.preventDefault();
        event.stopPropagation();
    }
    var project = getScreenshotBoostProject(appId);
    var modal = document.getElementById('screenshot-boost-modal');
    var body = document.getElementById('screenshot-boost-modal-body');
    if (!project || !modal || !body) return;
    var campaign = normalizeScreenshotBoostCampaign(project.screenshot_boost_campaign, appId, project.run_iteration);
    _screenshotBoostModalAppId = Number(appId || 0);
    body.innerHTML = `
        <div class="screenshot-boost-sheet__handle" aria-hidden="true"></div>
        <div class="screenshot-boost-sheet__head">
            <div class="screenshot-boost-sheet__icon" aria-hidden="true">${screenshotBoostCameraIconHtml('screenshot-boost-sheet__camera', 22)}</div>
            <div class="screenshot-boost-sheet__heading"><h3>${window.escapeHTML(window.t('screenshotBoostInfoTitle', {}, lang))}</h3></div>
        </div>
        <div class="screenshot-boost-info-card">
            <p>${window.escapeHTML(window.t('screenshotBoostInfoText', {}, lang))}</p>
            <strong>${window.escapeHTML(window.t('screenshotBoostInfoReward', { amount: formatScreenshotBoostAmount(campaign.reward_bust) }, lang))}</strong>
            <span>${window.escapeHTML(window.t('screenshotBoostInfoOnce', {}, lang))}</span>
        </div>
        <div class="screenshot-boost-sheet__actions screenshot-boost-sheet__actions--single">
            <button type="button" class="btn btn-primary" onclick="openScreenshotBoostSettings(${Number(appId || 0)}, event)">${window.escapeHTML(window.t('screenshotBoostToSettings', {}, lang))}</button>
        </div>
    `;
    modal.classList.add('active');
}

async function saveScreenshotBoostSettings(options) {
    // Never reserve/refund funds from cached defaults if the fresh settings failed to load.
    if (!_screenshotBoostSettingsLoaded) return;
    if (options && options.type) options = {};
    options = options && typeof options === 'object' ? options : {};
    var appId = Number(_screenshotBoostModalAppId || 0);
    var project = getScreenshotBoostProject(appId);
    var enabledNode = document.getElementById('screenshot-boost-enabled');
    var rewardNode = document.getElementById('screenshot-boost-reward');
    var poolNode = document.getElementById('screenshot-boost-pool');
    var controlNode = document.getElementById('screenshot-boost-control-days');
    var protectionNode = document.getElementById('screenshot-boost-protection-days');
    var saveButton = document.getElementById('screenshot-boost-save');
    var refundLink = document.getElementById('screenshot-boost-refund-link');
    var returnInline = document.getElementById('screenshot-boost-return-inline');
    var errorNode = document.getElementById('screenshot-boost-settings-error');
    if (!project || !enabledNode || !rewardNode || !poolNode || !controlNode || !protectionNode) return;
    var enabled = !!enabledNode.checked;
    var reward = Number(rewardNode.value || 0);
    var pool = getScreenshotBoostDraftPool();
    var previousPool = getScreenshotBoostSavedPool();
    if (options.refund) {
        enabled = false;
        pool = 0;
    } else if (!enabled) {
        pool = previousPool;
    }
    if (!Number.isInteger(reward) || reward <= 0 || reward > 100000 || !Number.isSafeInteger(pool) || pool < 0 || (enabled && pool < reward)) {
        if (errorNode) {
            errorNode.hidden = false;
            errorNode.textContent = window.t('screenshotBoostInvalid', {}, lang);
        }
        return;
    }
    if (saveButton) saveButton.disabled = true;
    if (refundLink) refundLink.disabled = true;
    if (returnInline) returnInline.disabled = true;
    if (errorNode) errorNode.hidden = true;
    try {
        var initData = typeof getTelegramInitDataRaw === 'function' ? getTelegramInitDataRaw() : ((window.tg && window.tg.initData) || '');
        var response = await fetch(API_BASE + '/projects/' + appId + '/screenshot-boost', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                enabled: enabled,
                reward_bust: reward,
                pool_bust: pool,
                reward_control_days: !!controlNode.checked,
                reward_protection_days: !protectionNode.disabled && !!protectionNode.checked,
                allow_wallet_spending: !!(document.getElementById('screenshot-boost-allow-wallet') || {}).checked,
                init_data: initData,
            }),
        });
        var payload = await response.json().catch(function() { return {}; });
        if (!response.ok || payload.status !== 'success') throw new Error(response.status === 422 ? 'invalid_amount' : (payload.code || payload.error || 'save_failed'));
        project.screenshot_boost_campaign = normalizeScreenshotBoostCampaign(payload.campaign, appId, project.run_iteration);
        if (window.ProjectParameters) window.ProjectParameters.recordSaved(project, 'screenshot_boost_campaign');
        _screenshotBoostModalBalance = Number(payload.balance_bust || 0);
        if (visibilityStats) visibilityStats.balance_bust = _screenshotBoostModalBalance;
        if (typeof setProjectsCache === 'function') {
            setProjectsCache({ projects: myProjects, visibilityStats: visibilityStats, ts: Date.now() });
        }
        closeScreenshotBoostModal();
        if (typeof renderProjects === 'function') renderProjects(true);
        if (typeof showToast === 'function') {
            var refunded = previousPool > 0 && pool === 0;
            var paused = !enabled && pool > 0;
            showToast(window.t(refunded ? 'screenshotBoostReturned' : (paused ? 'screenshotBoostPaused' : 'screenshotBoostSaved'), {}, lang));
        }
        if (window.tg && window.tg.HapticFeedback) window.tg.HapticFeedback.notificationOccurred('success');
    } catch (error) {
        if (errorNode) {
            errorNode.hidden = false;
            errorNode.textContent = String(error && error.message || '').indexOf('insufficient_bust') !== -1
                ? window.t('screenshotBoostInsufficient', {}, lang)
                : String(error && error.message || '').indexOf('invalid_amount') !== -1
                    ? window.t('screenshotBoostInvalid', {}, lang)
                    : window.t('screenshotBoostSaveError', {}, lang);
        }
    } finally {
        syncScreenshotBoostSettingsToggle();
        if (refundLink) refundLink.disabled = false;
        if (returnInline) returnInline.disabled = false;
    }
}

function returnScreenshotBoostPool() {
    saveScreenshotBoostSettings({ refund: true });
}

window.openScreenshotBoostSettings = openScreenshotBoostSettings;
window.openScreenshotBoostInfo = openScreenshotBoostInfo;
window.closeScreenshotBoostModal = closeScreenshotBoostModal;
window.syncScreenshotBoostSettingsToggle = syncScreenshotBoostSettingsToggle;
window.enableScreenshotBoostSettings = enableScreenshotBoostSettings;
window.saveScreenshotBoostSettings = saveScreenshotBoostSettings;
window.changeScreenshotBoostAmount = changeScreenshotBoostAmount;
window.syncScreenshotBoostBudgetPreview = syncScreenshotBoostBudgetPreview;
window.returnScreenshotBoostPool = returnScreenshotBoostPool;
window.syncScreenshotBoostWalletToggle = syncScreenshotBoostWalletToggle;

function captureProjectViewportAnchor(container) {
    if (!container || !isTabVisible('projects') || window.scrollY <= 0) return null;
    const cards = Array.from(container.querySelectorAll('.card[id^="project-card-"]'));
    const anchor = cards.find(function(card) {
        const rect = card.getBoundingClientRect();
        return rect.bottom > 0 && rect.top < window.innerHeight;
    });
    return anchor ? { id: anchor.id, top: anchor.getBoundingClientRect().top } : null;
}

function restoreProjectViewportAnchor(anchor) {
    if (!anchor || !isTabVisible('projects')) return;
    const node = document.getElementById(anchor.id);
    if (!node) return;
    const delta = node.getBoundingClientRect().top - anchor.top;
    if (Math.abs(delta) > 1) window.scrollBy(0, delta);
}



function buildDeveloperProfileWidget() {
    const container = document.createElement('div');
    if (visibilityStats) {
        let reliabilityValue = '';
        let isNewbie = true;
        let statusText = '';
        let metricClass = 'metric-card-success';
        if (typeof visibilityStats.reliability_index !== 'undefined' && visibilityStats.reliability_index !== null) {
            const score = Number(visibilityStats.reliability_index);
            const status = visibilityStats.reliability_status || 'newbie';
            isNewbie = (status === 'newbie');
            reliabilityValue = isNewbie ? window.t('reliabilityDashStatus_newbie', {}, lang) : String(Math.round(score));
            statusText = isNewbie ? '' : window.t('reliabilityDashStatus_' + status, {}, lang);
            if (isNewbie) metricClass = 'metric-card-neutral';
            else if (status === 'bad') metricClass = 'metric-card-danger';
            else if (status === 'minimal') metricClass = 'metric-card-warning';
            else if (status === 'basic') metricClass = 'metric-card-success';
            else if (status === 'active') metricClass = 'metric-card-success';
            else if (status === 'expert') metricClass = 'metric-card-success';
        } else {
            const reliability = calculateReliability(visibilityStats.total_expected_checkins, visibilityStats.total_actual_checkins);
            isNewbie = (reliability.percent === null);
            reliabilityValue = isNewbie ? reliability.text : String(reliability.percent);
            statusText = isNewbie ? '' : reliability.text;
            if (isNewbie) metricClass = 'metric-card-neutral';
            else if (reliability.percent >= 80) metricClass = 'metric-card-success';
            else if (reliability.percent >= 65) metricClass = 'metric-card-warning';
            else metricClass = 'metric-card-danger';
        }
        const goldenCount = Number(visibilityStats.golden_count || 0);
        const totalGrants = Number(visibilityStats.grant_tests_count || 0);
        const completedTests = Number(visibilityStats.completed_tests || 0);
        const activeTests = Number(visibilityStats.my_active_tests || 0);
        const seasonCached = (visibilityStats && visibilityStats.contribution_season) || {};
        const seasonReady = !!(seasonCached && (seasonCached.ends_at || seasonCached.season_number != null || seasonCached._loaded));
        const seasonRankRaw = seasonCached.rank;
        const seasonRank = seasonRankRaw != null ? Number(seasonRankRaw) : null;
        const hasSeasonRank = !!(seasonRank && seasonRank > 0);
        let contributionPrimary = '—';
        if (seasonReady && hasSeasonRank) {
            contributionPrimary = '#' + Math.round(seasonRank);
        }
        let contributionTimer = '';
        const endsAtMs = Date.parse(String(seasonCached.ends_at || ''));
        if (Number.isFinite(endsAtMs)) {
            // Match modal countdown: full days remaining via floor (not ceil).
            const daysLeft = Math.max(0, Math.floor((endsAtMs - Date.now()) / 86400000));
            contributionTimer = window.t('metricSprintDaysLeft', { days: daysLeft }, lang) || ('Осталось ' + daysLeft + ' дн.');
        }
        const balanceAmount = (typeof formatUiAmount === 'function')
            ? formatUiAmount(visibilityStats.balance_bust || 0, 1)
            : String(Math.round(Number(visibilityStats.balance_bust || 0) * 10) / 10);
        const projectsList = (typeof myProjects !== 'undefined' && Array.isArray(myProjects)) ? myProjects : ((visibilityStats && visibilityStats.projects) || []);
        const reservedBust = projectsList.reduce(function(acc, p) {
            if (!p) return acc;
            if(p.phase==='live'){
                const lpc = p.live_project_control || {};
                return acc + Math.max(0, Number(lpc.pool_available || 0)) + Math.max(0, Number(lpc.reserved_bust || 0));
            }
            const status = String(p.status || p.app_status || 'active').toLowerCase();
            if (status === 'completed' || status === 'archived') return acc;
            const screenshotPool = Number(p.screenshot_boost_campaign && p.screenshot_boost_campaign.pool_remaining || 0);
            const mode = String(p.mode || 'mutual').toLowerCase();
            if (mode !== 'bounty' && mode !== 'hybrid') return acc + Number(p.protection_bust_pool || 0) + screenshotPool;
            const limit = Number(p.limit_bounty || 0);
            const rate = Number(p.bounty_per_tester || 0);
            const protection = Number(p.protection_bust_pool || 0);
            return acc + (limit * rate) + protection + screenshotPool;
        }, 0);
        const reservedBustFormatted = (typeof formatUiAmount === 'function')
            ? formatUiAmount(reservedBust, 1)
            : String(Math.round(Number(reservedBust || 0) * 10) / 10);
        const profileSummary = window.SmartTopBar ? SmartTopBar.profileSummary() : null;
        const achievementsLine = window.escapeHTML(
            profileSummary ? profileSummary.closed : formatDeveloperAchievements(completedTests, goldenCount, totalGrants, activeTests)
        );
        const sprintView = window.ProfileReputation ? ProfileReputation.sprintCardHtml() : null;
        const deltaChip = function (kind) {
            const deltas = (visibilityStats && visibilityStats.deltas_7d) || {};
            const raw = deltas[kind];
            if (raw == null || raw === '' || !Number.isFinite(Number(raw)) || Number(raw) === 0) return '';
            const value = Number(raw);
            const up = value > 0;
            const abs = Math.abs(value);
            const locale = lang === 'ru' ? 'ru-RU' : 'en-US';
            const digits = kind === 'reliability' || kind === 'karma' ? 1 : 0;
            const body = abs.toLocaleString(locale, { maximumFractionDigits: digits, minimumFractionDigits: kind === 'reliability' ? 1 : 0 });
            const suffix = kind === 'reliability' ? '%' : '';
            return `<span class="metric-delta ${up ? 'is-up' : 'is-down'}">${up ? '↑' : '↓'} ${up ? '+' : '-'}${body}${suffix}</span>`;
        };
        const dashHtml = `
            <div class="developer-widget">
                <div class="developer-widget-kicker">${window.t('developerWidgetTitle', {}, lang)}</div>
                <div class="developer-widget-header">
                    <div class="developer-widget-info">
                        <div class="developer-widget-stats-line">${achievementsLine}</div>
                    </div>
                </div>
                <div class="metrics-grid">
                    <button type="button" class="metric-card metric-card-clickable ${metricClass}" onclick="showReliabilityInfo()">
                        <div class="metric-card-top">
                            <span class="metric-label">${window.t('metricReliabilityV2', {}, lang)}</span>
                            ${deltaChip('reliability')}
                            <span class="metric-chevron">›</span>
                        </div>
                        <div class="metric-value">
                            ${window.escapeHTML(reliabilityValue)}${!isNewbie ? ' %' : ''}
                            ${statusText ? `<span class="metric-value-status" style="font-size: 11px; opacity: 0.85; font-weight: normal; margin-left: 4px;">(${window.escapeHTML(statusText)})</span>` : ''}
                        </div>
                    </button>
                    <button type="button" class="metric-card metric-card-clickable metric-card-gold" onclick="showKarmaInfo()">
                        <div class="metric-card-top">
                            <span class="metric-label">${window.t('metricKarma', {}, lang)}</span>
                            ${deltaChip('karma')}
                            <span class="metric-chevron">›</span>
                        </div>
                        <div class="metric-value">${formatUiAmount(visibilityStats.ownerKarma || 0, 1)} <span class="metric-value-mark">${typeof window.karmaIconHtml === 'function' ? window.karmaIconHtml('karma-yin-icon--inline') : '☯️'}</span></div>
                    </button>
                    <button type="button" class="metric-card metric-card-clickable metric-card-primary" onclick="openEarnBustModal()">
                        <div class="metric-card-top">
                            <span class="metric-label">${window.t('metricBalanceBust', {}, lang) || 'Баланс'} $BUST</span>
                            ${window.ProfileReputation ? ProfileReputation.bustBadgeHtml() : ''}
                            <span class="metric-chevron">›</span>
                        </div>
                        <div class="metric-bust-body">
                            <div class="metric-value">${window.escapeHTML(balanceAmount)} <span class="metric-value-mark">💎</span></div>
                            ${reservedBust > 0 ? `<div class="metric-bust-reserved">${window.escapeHTML(reservedBustFormatted)} ${window.t('metricBustReservedLabel', {}, lang) || 'в резерве'}</div>` : ''}
                        </div>
                    </button>
                    <button type="button" class="metric-card metric-card-clickable metric-card-neutral metric-card-sprint" onclick="showContributionInfo()">
                        <div class="metric-card-top">
                            <span class="metric-label">${window.t('profileSprintCardLabel', {}, lang) || (lang === 'ru' ? 'Вклад и Спринт' : 'Contribution and Sprint')}</span>
                            ${sprintView ? sprintView.badge : ''}
                            <span class="metric-chevron">›</span>
                        </div>
                        <div class="metric-sprint-body">
                            ${sprintView ? sprintView.body : `<div class="metric-value">${window.escapeHTML(contributionPrimary)}</div>`}
                        </div>
                    </button>
                </div>
                ${window.ReviewCredits ? ReviewCredits.widget() : ''}
            </div>
        `;
        container.insertAdjacentHTML('beforeend', dashHtml);
        if (window.ReviewCredits) ReviewCredits.refresh().catch(function(){});

        // Soft-prefetch current sprint once per session so the widget is stable (no text jump).
        if (!window.__contribSeasonPrefetch && typeof window.fetchContributionCurrent === 'function') {
            window.__contribSeasonPrefetch = true;
            window.fetchContributionCurrent().then(function(result) {
                if (!result || result.status !== 'success' || !result.season) {
                    if (visibilityStats) {
                        visibilityStats.contribution_season = Object.assign({}, visibilityStats.contribution_season || {}, {
                            _loaded: true,
                        });
                    }
                    return;
                }
                if (typeof window._cacheContributionSeasonSnapshot === 'function') {
                    window._cacheContributionSeasonSnapshot(result);
                } else if (visibilityStats) {
                    const me = result.me || {};
                    const season = result.season || {};
                    visibilityStats.contribution_season = {
                        rank: me.rank != null ? Number(me.rank) : null,
                        score: Number(me.contribution_score || 0),
                        season_number: season.season_number != null ? Number(season.season_number) : null,
                        ends_at: season.ends_at || null,
                        gap_to_top5: Number(result.gap_to_top5 || 0),
                        _loaded: true,
                    };
                }
                const sprintCard = document.querySelector('#hud-profile .metric-card-sprint') || container.querySelector('.metric-card-sprint');
                if (sprintCard && window.ProfileReputation) ProfileReputation.fillSprintCard(sprintCard);
                if (window.SmartTopBar) SmartTopBar.refresh();
            }).catch(function() { /* ignore */ });
        }
    }

    return container.firstElementChild;
}

function renderProjects(force) {
    if (!force && !isTabVisible('projects')) return;
    if (typeof window.deferUntilProjectsScrollIdle === 'function' && window.deferUntilProjectsScrollIdle(
        'render-projects',
        function() { renderProjects(force); }
    )) return;
    if (typeof window.syncHomeScreenUi === 'function') {
        window.syncHomeScreenUi();
    }
    const container = document.getElementById('projects-list');
    if (!container) return;
    const viewportAnchor = captureProjectViewportAnchor(container);
    const liveControl = container.contains(document.activeElement)
        ? document.activeElement.closest('[data-lws-fold],[data-lws-open]') : null;
    const liveFocusCard = liveControl?.closest('.lws-card')?.id;
    const liveFocusArea = liveControl?.dataset.lwsOpen;
    const openSettingsDrawerIds = Array.from(container.querySelectorAll('.project-settings-drawer.active'))
        .map((drawer) => Number(String(drawer.id || '').replace('settings-drawer-', '')))
        .filter(Boolean);
    container.innerHTML = '';

    if (window.SmartTopBar) SmartTopBar.refresh();
    else { const widget=buildDeveloperProfileWidget(); if(widget)container.appendChild(widget); }

    const hasModerationInArchive = typeof archivedProjects !== 'undefined' && Array.isArray(archivedProjects) && archivedProjects.some(function(p) {
        var phase = typeof resolvePipelineProjectPhase === 'function'
            ? resolvePipelineProjectPhase(p)
            : String(p.phase || '').toLowerCase();
        return phase === 'moderation';
    });


    renderGuaranteedOrdersSection(container);
    renderGuaranteedDraftBanner(container);

    if (myProjects.length === 0 && !hasModerationInArchive) {
        container.insertAdjacentHTML('beforeend', `
            <div class="empty-state">
                <div class="empty-icon">📂</div>
                <p>${t.emptyProjects}</p>
            </div>
        `);
        if(window.LiveProjectAdd)LiveProjectAdd.mount();
        if (typeof updatePipelineHeader === 'function') updatePipelineHeader();
        if (typeof window.updateProjectsRefreshUi === 'function') {
            window.updateProjectsRefreshUi();
        }
        if (typeof window.markProjectsViewClean === 'function') {
            window.markProjectsViewClean();
        }
        restoreProjectViewportAnchor(viewportAnchor);
        return;
    }

    container.insertAdjacentHTML(
        'beforeend',
        '<h2 class="guaranteed-orders-section__title projects-mutual-section-title">' +
            window.escapeHTML(getProjectUiText('mutualOrdersSectionTitle', 'Mutual testing')) +
        '</h2>'
    );

    if (localStorage.getItem('hideDeleteReminder') !== 'true') {
        const reminder = document.createElement('div');
        reminder.className = 'projects-completion-reminder';
        reminder.style.cssText = 'background-color: rgba(52, 199, 89, 0.15); color: var(--text-color); padding: 12px 16px; border-radius: 12px; margin-bottom: 16px; font-size: 13px; line-height: 1.4; display: flex; align-items: flex-start; gap: 8px;';
        reminder.innerHTML = `<span style="flex: 1;">${t.deleteReminderPositive}</span><button onclick="this.parentElement.remove(); localStorage.setItem('hideDeleteReminder','true');" style="background: none; border: none; font-size: 18px; cursor: pointer; color: var(--hint-color); flex-shrink: 0; padding: 0; line-height: 1;">✕</button>`;
        container.appendChild(reminder);
    }

    const today = getLocalDate();
    const todayDate = new Date(today);

    function resolveProjectPhaseForRender(project) {
        if (typeof resolvePipelineProjectPhase === 'function') return resolvePipelineProjectPhase(project);
        var phase = String(project.phase || 'testing').trim().toLowerCase();
        var status = String(project.app_status || project.status || '').trim().toLowerCase();
        if (status !== 'completed' && status !== 'archived') return 'testing';
        if (phase === 'live') return 'live';
        if (status === 'completed' || phase === 'moderation') return 'moderation';
        return 'testing';
    }

    // ── Pipeline split: testing / moderation / live ──
    const activeProjects = myProjects.filter(function(p) {
        return resolveProjectPhaseForRender(p) !== 'moderation';
    });

    const moderationFromActive = myProjects.filter(function(p) {
        return resolveProjectPhaseForRender(p) === 'moderation';
    });
    const moderationFromArchived = (typeof archivedProjects !== 'undefined' ? archivedProjects : [])
        .filter(function(p) {
            var id = String(p.app_id || p.id || '');
            if (myProjects.some(function(current) { return id && String(current.id || current.app_id || '') === id; })) return false;
            return resolveProjectPhaseForRender(p) === 'moderation';
        })
        .map(function(p) {
            // Normalize archived projects properties to match myProjects schema
            return Object.assign({}, p, {
                id: p.app_id || p.id,
                status: p.status || 'completed',
                app_status: p.status || 'completed',
                name: p.name,
                package: p.package_name || p.package || '',
                icon_url: p.icon_url,
                google_group_url: p.google_group_url,
                instructions: p.instructions || '',
                testers: p.testers || [],
                is_visible: p.is_visible !== false,
                is_accepting_new_testers: p.is_accepting_new_testers !== false,
                visibility_mode: p.visibility_mode || 'public',
                created_at: p.created_at || null,
                likes: p.likes || [],
                likes_used: p.likes_used || 0,
                likes_max: p.likes_max || 1,
                mode: p.mode || 'mutual',
                test_mode: p.test_mode || 'google_group',
                accepts_email_testers: !!p.accepts_email_testers,
                target_lang: p.target_lang || 'ALL',
                request_reviews: p.request_reviews !== false,
                limit_mutual: p.limit_mutual || 0,
                limit_bounty: p.limit_bounty || 0,
                bounty_per_tester: p.bounty_per_tester || 0,
                google_sync_day: p.google_sync_day || 0,
                sync_message: p.sync_message || '',
                is_setup_completed: p.is_setup_completed !== false,
                last_sync_date: p.last_sync_date || null,
                sync_notification_sent: !!p.sync_notification_sent,
                last_owner_activity: p.last_owner_activity || null,
                published_to_market_at: p.published_to_market_at || null,
                last_mass_invite_at: p.last_mass_invite_at || null,
                last_mass_invite_sent_count: Number(p.last_mass_invite_sent_count || 0),
                run_iteration: Number(p.run_iteration || 1),
                feedback_new_count: p.feedback_new_count || 0,
                feedback_total_count: p.feedback_total_count || 0,
                bugs_new_count: Number(p.bugs_new_count || 0),
                bugs_total_count: Number(p.bugs_total_count || 0),
                ideas_new_count: Number(p.ideas_new_count || 0),
                ideas_total_count: Number(p.ideas_total_count || 0),
                reviews_new_count: Number(p.reviews_new_count || 0),
                reviews_total_count: Number(p.reviews_total_count || 0),
                impressions_new_count: Number(p.impressions_new_count || 0),
                impressions_total_count: Number(p.impressions_total_count || 0),
                results_summary: p.results_summary || {},
                guest_testers_count: Number(p.guest_testers_count || 0),
                paid_protection_days: Number(p.purchased_protection_days || p.paid_protection_days || 0),
                protection_bust_pool: Number(p.protection_bust_pool || 0),
                consumed_pending_hours: Number(p.consumed_pending_hours || 0),
                pending_completion_started_at: p.pending_completion_started_at || null,
                phase: 'moderation'
            });
        });

    const moderationProjects = moderationFromActive.concat(moderationFromArchived).filter(function(project, index, list) {
        var projectId = String(project.id || project.app_id || '');
        if (!projectId) return true;
        return list.findIndex(function(item) {
            return String(item.id || item.app_id || '') === projectId;
        }) === index;
    });

    const testingProjects = activeProjects.filter(function(p) {
        return resolveProjectPhaseForRender(p) === 'testing';
    });
    const liveProjects = activeProjects.filter(function(p) {
        return resolveProjectPhaseForRender(p) === 'live';
    });

    var testingSection = null;
    var liveSection = null;

    if (testingProjects.length > 0) {
        testingSection = document.createElement('div');
        testingSection.id = 'pipeline-section-testing';
        testingSection.className = 'pipeline-section';
        const activeHeader = document.createElement('div');
        activeHeader.className = 'moderation-section-header';
        activeHeader.textContent = window.t('activeSectionTitle', {}, lang);
        testingSection.appendChild(activeHeader);
        container.appendChild(testingSection);
    } else {
        const testingAnchor = document.createElement('div');
        testingAnchor.id = 'pipeline-section-testing';
        testingAnchor.className = 'pipeline-section pipeline-section--empty';
        container.appendChild(testingAnchor);
    }

    if (liveProjects.length > 0) {
        liveSection = document.createElement('div');
        liveSection.id = 'pipeline-section-live';
        liveSection.className = 'pipeline-section';
        const liveHeader = document.createElement('div');
        liveHeader.className = 'moderation-section-header';
        liveHeader.textContent = window.t('pipelineLiveSectionTitle', {}, lang);
        liveSection.appendChild(liveHeader);
    }

    activeProjects.forEach(function(project, index) {
        const phase = resolveProjectPhaseForRender(project);
        const cardParent = phase === 'live' ? liveSection : testingSection;
        try {
        const card = document.createElement('div');
        const isInactive = !project.is_visible;
        const projectStatus = String(project.app_status || project.status || 'active').toLowerCase();
        const isPendingCompletion = projectStatus === 'pending_completion';
        const safeProjectName = window.escapeHTML(project.name || window.t('unknownLabel', {}, lang));

        const platformDays = getProjectPlatformDay(project.created_at, project.restarted_at || project.last_restarted_at);
        const rawGoogleDay = _isProjectSyncedSafe(project)
            ? getProjectCurrentGoogleDay(project, platformDays)
            : platformDays;
        const currentGoogleDay = Math.max(1, Number.isFinite(rawGoogleDay) ? rawGoogleDay : 1);

        const isOvertime = platformDays > 14;
        const needsSyncAttention = phase !== 'live' && (isPendingCompletion || projectNeedsConsoleSync(project, { platformDays: platformDays }));
        const hasNewFeedback = (project.feedback_new_count || 0) > 0;
        const requiresAttention = needsSyncAttention || hasNewFeedback;
        let cardClass = isInactive ? 'card card-inactive' : 'card';
        if (!isInactive && !isOvertime && !isPendingCompletion) cardClass += ' card-stage-active';
        if (isOvertime) cardClass += ' card-overtime card-stage-protection';
        if (isPendingCompletion) cardClass += ' card-pending-release card-stage-buffer';
        const pendingIssueTesters = (project.testers || []).filter((tester) => !!tester.issue_reported_at && !tester.issue_fixed_at);
        const hasAccessOverlay = project.status === 'access_error' && pendingIssueTesters.length > 0;

        const collapsedVal = localStorage.getItem('project_card_collapsed_' + project.id);
        // Card collapse hides the dashboard below the state strip; tester roster has its own toggle.
        const isCollapsed = collapsedVal !== null ? (collapsedVal === 'true') : true;
        if (isCollapsed) cardClass += ' card-collapsed';
        const testersCollapsedVal = localStorage.getItem('project_testers_collapsed_' + project.id);
        const isTestersCollapsed = testersCollapsedVal !== null ? (testersCollapsedVal === 'true') : true;
        if (isTestersCollapsed) cardClass += ' card-testers-collapsed';

        card.className = cardClass + (hasAccessOverlay ? ' card-has-access-issue' : '');
        card.id = `project-card-${project.id}`;
        card.setAttribute('data-project-id', String(project.id));
        card.setAttribute('data-project-phase', resolveProjectPhaseForRender(project));
        if (requiresAttention || hasAccessOverlay) {
            card.setAttribute('data-project-has-alert', 'true');
        }

        const allProjectTesters = (Array.isArray(project.testers) ? project.testers : []).filter(function(tester){return phase !== 'live' || tester.is_live_tester || tester.connection_type === 'live' || tester.live_bridge;});
        const guestTesters = allProjectTesters.filter(function(tester) {
            return !!tester.is_guest_tester || !!tester.is_external;
        });
        const regularTesters = allProjectTesters.filter(function(tester) {
            return !tester.is_guest_tester && !tester.is_external;
        });
        const activeRegularTesters = regularTesters.filter(function(tester) {
            return !tester.is_left_soft;
        });
        const leftSoftCount = regularTesters.filter(function(tester) {
            return !!tester.is_left_soft;
        }).length;
        const guestTesterCount = Math.max(Number(project.guest_testers_count || 0), guestTesters.length);

        const liveWorkspace = phase === 'live' && window.LiveProjectWorkspace;
        const deferLiveTeam = !!(liveWorkspace && isCollapsed && (!liveWorkspace.selectedArea || liveWorkspace.selectedArea(project.id) !== 'team'));
        const buildTestersMarkup = function () {
        let testersHtml = '';
        let testerRowsHtml = '';
        // Roster signals surfaced in the collapsed "All testers" summary.
        let attentionCount = 0;
        let mutualDebtCount = 0;
        let brokenLinkCount = 0;
        if (regularTesters.length > 0) {
            regularTesters.forEach((tester) => {
                const joinType = String(tester.join_type || 'invite').toLowerCase();
                const reciprocalAppId = Number(tester.reciprocal_app_id || 0);
                const isMutualLike = joinType === 'mutual' || joinType === 'prelaunch';
                const exchangeState = tester.exchange_state && Number(tester.exchange_state.version || 0) >= 1
                    ? tester.exchange_state
                    : null;
                const partnerProgressStatus = String(tester.reciprocal_partner_progress_status || '').toLowerCase();
                const isPartnerLeft = partnerProgressStatus === 'abandoned'
                    || partnerProgressStatus === 'justified_exit'
                    || partnerProgressStatus === 'kicked_by_owner'
                    || partnerProgressStatus === 'canceled_neutral'
                    || partnerProgressStatus === 'dropped';
                const isBrokenReciprocal = isMutualLike && (
                    exchangeState
                        ? !!exchangeState.is_broken
                        : (reciprocalAppId <= 0 || !!tester.is_broken_reciprocal || isPartnerLeft)
                );
                const isLeftSoft = !!tester.is_left_soft;
                if (isBrokenReciprocal
                    && !isLeftSoft
                    && typeof isBrokenTesterDismissed === 'function'
                    && isBrokenTesterDismissed(project.id, tester.tester_id)) {
                    return;
                }

                let nameHtml = '';
                let cleanUsername = '';
                const isContractTester = joinType === 'bounty';
                const isInviteLikeTester = joinType === 'direct' || joinType === 'invite';
                const isMutualDebt = isMutualLike && (
                    exchangeState ? !!exchangeState.is_mutual_debt : !!tester.is_mutual_debt
                );
                let testerPrefixHtml = '';
                if (tester.is_live_tester || tester.connection_type === 'live' || tester.live_bridge) {
                    testerPrefixHtml = '<span class="tester-live-prefix" title="Live">🚀</span>';
                } else if (isMutualDebt) {
                    testerPrefixHtml = '<span class="tester-debt-prefix" title="' + window.escapeHTML(window.t('linkedBadgeDebt', {}, lang)) + '">⚖️</span>';
                } else if (isBrokenReciprocal) {
                    testerPrefixHtml = '<span class="tester-broken-prefix" style="margin-right:2px;" title="' + window.escapeHTML(window.t('barterChipBroken', {}, lang) || '💔 Взаимка') + '">💔</span>';
                } else if (isContractTester) {
                    testerPrefixHtml = '<span class="tester-contract-prefix">💎</span>';
                } else if (isInviteLikeTester) {
                    testerPrefixHtml = '<span class="tester-invite-prefix">🔗</span>';
                }
                let testerDay = 0;
                const testerCycleMetrics = exchangeState && exchangeState.left && exchangeState.left.metrics || null;
                if (testerCycleMetrics && Number(testerCycleMetrics.testing_days || 0) > 0) {
                    testerDay = Number(testerCycleMetrics.testing_days || 0);
                } else if (tester.testing_days != null && Number(tester.testing_days) > 0) {
                    testerDay = Number(tester.testing_days);
                } else if (tester.start_date) {
                    if (typeof getUserTestingDay === 'function') {
                        testerDay = getUserTestingDay(tester.start_date, tester.testing_days);
                    } else {
                        const startDt = new Date(tester.start_date);
                        if (!Number.isNaN(startDt.getTime())) {
                            testerDay = Math.max(1, Math.floor((todayDate - startDt) / (1000 * 60 * 60 * 24)) + 1);
                        }
                    }
                }
                const testerDayHtml = testerDay > 0
                    ? `<span class="tester-day-badge">[${window.escapeHTML(String(testerDay))}]</span>`
                    : '';
                if (tester.username) {
                    cleanUsername = tester.username.replace('@', '');
                    nameHtml = `<span class="tester-name">${testerDayHtml}${testerPrefixHtml}<span class="tester-primary-label notranslate">@${window.escapeHTML(cleanUsername)}</span></span>`;
                } else if (tester.full_name) {
                    nameHtml = `<span class="tester-name">${testerDayHtml}${testerPrefixHtml}<span class="tester-primary-label">${window.escapeHTML(tester.full_name)}</span></span>`;
                } else {
                    nameHtml = `<span class="tester-name">${testerDayHtml}${testerPrefixHtml}<span class="tester-id">${window.t('idLabel', { id: tester.tester_id }, lang)}</span></span>`;
                }

                let statusHtml = '';
                const daysDiff = rosterCheckinDaysAgo(tester, today);
                if (isLeftSoft) {
                    statusHtml = `<span class="tester-status is-left-soft">${window.escapeHTML(window.t('testerLeftSoftStatus', {}, lang))}</span>`;
                } else {
                    let testerStatusClass = 'is-red';
                    let testerStatusIcon = '🔴';
                    let testerStatusText = t.statusNotOpened;
                    if (daysDiff == null) {
                        // keep default red / not opened
                    } else if (daysDiff === 0) {
                        testerStatusClass = 'is-green';
                        testerStatusIcon = '🟢';
                        testerStatusText = t.statusToday;
                    } else {
                        if (daysDiff === 1) {
                            testerStatusClass = 'is-yellow';
                            testerStatusIcon = '🟡';
                            testerStatusText = t.statusYesterday;
                        } else if (daysDiff >= 2 && daysDiff <= 3) {
                            testerStatusClass = 'is-orange';
                            testerStatusIcon = '🟠';
                            testerStatusText = `${daysDiff} ${t.statusDaysAgo}`;
                        } else {
                            testerStatusClass = 'is-red';
                            testerStatusIcon = '🔴';
                            testerStatusText = `${daysDiff} ${t.statusDaysAgo}`;
                        }
                    }
                    statusHtml = `<span class="tester-status ${testerStatusClass}">${testerStatusIcon} ${window.escapeHTML(testerStatusText)}</span>`;
                }

                // Backend already calculated this in the tester's local day and
                // embedded the same value in exchange_state. Do not derive a
                // second streak from dates in the browser.
                const exchangeMetrics = tester.exchange_state
                    && Number(tester.exchange_state.version || 0) >= 1
                    && tester.exchange_state.left
                    && tester.exchange_state.left.metrics;
                const consecutiveSkips = Number(
                    exchangeMetrics && exchangeMetrics.consecutive_skips != null
                        ? exchangeMetrics.consecutive_skips
                        : (tester.consecutive_skips || 0)
                );
                if (!isLeftSoft) {
                    if (consecutiveSkips >= 3) attentionCount++;
                    if (isMutualDebt) mutualDebtCount++;
                    if (isBrokenReciprocal) brokenLinkCount++;
                }
                let warningHtml = '';
                if (!isLeftSoft && consecutiveSkips >= 3) {
                    warningHtml = `<span class="tester-icon-action tester-warn-action" role="button" tabindex="0" title="${window.escapeHTML(window.t('kickTesterConsecutiveSkips', { count: consecutiveSkips }, lang))}" onclick="event.stopPropagation(); openTesterLinkStatusFromRow(${Number(project.id)}, ${Number(tester.tester_id)}, event)">⚠️</span>`;
                }

                let brokenHtml = '';

                let screenshotDayHtml = '';
                if (!isLeftSoft && isMandatoryScreenshotDay(testerDay)) {
                    screenshotDayHtml = `<span class="tester-icon-action" onclick="event.stopPropagation(); showScreenshotDayAlert()">📸</span>`;
                }

                let karmaHtml = '';
                const alreadyLiked = (project.likes || []).some((like) => like.tester_id === tester.tester_id);
                if (!isLeftSoft && alreadyLiked) {
                    karmaHtml = '<span class="tester-icon-action tester-icon-muted" title="Karma">+' +
                        (typeof window.karmaIconHtml === 'function' ? window.karmaIconHtml('karma-yin-icon--inline') : '☯️') +
                    '</span>';
                }

                const joinTypeLabel = (tester.is_live_tester || tester.connection_type === 'live' || tester.live_bridge) ? '🚀 Live' : isMutualDebt
                    ? window.t('linkedBadgeDebt', {}, lang)
                    : (isContractTester
                    ? window.t('linkedBadgeBounty', {}, lang)
                    : (isInviteLikeTester
                        ? window.t('linkedBadgeDirect', {}, lang)
                        : (isMutualLike ? window.t('linkedBadgeMutual', {}, lang) : '')));

                let rowHtml = '';
                if (isLeftSoft) {
                    const leftLabel = tester.username
                        ? `@${window.escapeHTML(String(tester.username).replace(/^@+/, ''))}`
                        : (tester.full_name
                            ? window.escapeHTML(tester.full_name)
                            : window.escapeHTML(window.t('idLabel', { id: tester.tester_id }, lang)));
                    const leftDayHtml = testerDay > 0
                        ? `<span class="tester-day-badge">[${window.escapeHTML(String(testerDay))}]</span>`
                        : '';
                    rowHtml = `
                    <li class="tester-row-left-soft">
                        <div class="tester-row-main">
                            <span class="tester-name">${leftDayHtml}${tester.is_live_tester || tester.connection_type === 'live' || tester.live_bridge ? testerPrefixHtml : '<span class="tester-left-prefix" aria-hidden="true">💔</span>'}<span class="tester-primary-label notranslate">${leftLabel}</span></span>
                        </div>
                        <div class="tester-row-meta">
                            <button type="button" class="tester-leave-chip" onclick="event.stopPropagation(); openLeftTesterLinkStatus(${Number(project.id)}, ${Number(tester.tester_id)}, event)">${window.escapeHTML(window.t('testerLeftChip', {}, lang))}</button>
                        </div>
                    </li>
                    `;
                } else {
                    const archiveBtnHtml = '';
                    const chevronHtml = '<span class="tester-chevron">›</span>';
                    const rowClick = `onclick="openDossierModal('${escapeInlineJsString(cleanUsername)}', ${tester.tester_id}, ${project.id})" style="cursor: pointer;"`;
                    rowHtml = `
                    <li ${rowClick}>
                        <div class="tester-row-main">
                            ${nameHtml}
                            ${screenshotDayHtml}
                            ${warningHtml}
                            ${brokenHtml}
                            ${karmaHtml}
                        </div>
                        <div class="tester-row-meta">
                            ${statusHtml}
                            ${archiveBtnHtml}
                            ${chevronHtml}
                        </div>
                    </li>
                `;
                }
                testerRowsHtml += rowHtml;
            });
        }

        if (guestTesters.length > 0) {
            guestTesters.forEach(function(tester) {
                var cleanUsername = String(tester.username || '').trim().replace(/^@+/, '');
                var testerLabel = cleanUsername
                    ? '@' + cleanUsername
                    : window.t('idLabel', { id: Number(tester.tester_id || 0) }, lang);
                var guestOriginType = getGuestOriginType(tester.external_source);
                var guestListPrefix = guestOriginType === 'manual' ? '✍️' : '👽';
                var controlMeta = getExternalTesterControlMeta(tester);
                var currentDay = getExternalCurrentTestingDay(tester);
                var isControlToday = controlMeta.tone === 'green';
                var testerDayHtml = currentDay > 0
                    ? `<span class="tester-day-badge">[${window.escapeHTML(String(Number(currentDay || 0)))}]</span>`
                    : '';
                var screenshotDayHtml = isControlToday
                    ? `<span class="tester-icon-action" onclick="event.stopPropagation(); showScreenshotDayAlert()">📸</span>`
                    : '';
                var statusLabel = controlMeta.label;
                testerRowsHtml += `
                    <li onclick="openGuestTesterDetailsModal(${project.id}, ${Number(tester.progress_id || 0)}, event)" style="cursor: pointer;">
                        <div class="tester-row-main">
                            <span class="tester-name">${testerDayHtml}<span class="tester-guest-prefix">${window.escapeHTML(guestListPrefix)}</span><span class="tester-primary-label notranslate">${window.escapeHTML(testerLabel)}</span></span>
                            ${screenshotDayHtml}
                        </div>
                        <div class="tester-row-meta">
                            <span class="tester-status is-${window.escapeHTML(controlMeta.tone)}">${window.escapeHTML(statusLabel)}</span>
                            <span class="tester-chevron">›</span>
                        </div>
                    </li>
                `;
            });
        }

        if (testerRowsHtml) {
            testersHtml = `<ul class="tester-list">${testerRowsHtml}</ul>`;
        } else {
            testersHtml = `<p class="no-testers">${t.noTesters}</p>`;
        }
        return { testersHtml, attentionCount, mutualDebtCount, brokenLinkCount };
        };
        const builtRoster = deferLiveTeam
            ? { testersHtml: '', attentionCount: 0, mutualDebtCount: 0, brokenLinkCount: 0 }
            : buildTestersMarkup();
        const testersHtml = builtRoster.testersHtml;
        const attentionCount = builtRoster.attentionCount;
        const mutualDebtCount = builtRoster.mutualDebtCount;
        const brokenLinkCount = builtRoster.brokenLinkCount;

        const pendingIssueProgressIds = pendingIssueTesters
            .map(function(tester) {
                return Number(tester.progress_id || 0);
            })
            .filter(function(progressId) {
                return progressId > 0;
            });
        const isPaidAccessIssue = pendingIssueTesters.some(function(tester) {
            return String(tester.issue_kind || '') === 'paid_license_misconfigured'
                || String(tester.issue_reason || '').startsWith('paid_license_misconfigured');
        }) || String(project.access_issue_kind || '') === 'paid_license_misconfigured';
        const accessOverlayTesterMetaKey = isPaidAccessIssue ? 'accessOverlayPaidTesterReported' : 'accessOverlayTesterReported';
        const affectedCount = pendingIssueTesters.length;
        const affectedCountKey = affectedCount === 1
            ? 'accessOverlayAffectedOne'
            : (affectedCount >= 2 && affectedCount <= 4 ? 'accessOverlayAffectedFew' : 'accessOverlayAffectedMany');
        const resolveAllLabel = pendingIssueProgressIds.length > 1
            ? window.t('accessOverlayResolveAllBtn', {}, lang)
            : window.t('accessOverlayResolveBtn', {}, lang);
        const accessIssueRowsHtml = pendingIssueTesters.map(function(tester) {
            const testerUsernameRaw = String(tester.username || '').trim().replace(/^@+/, '');
            const testerLabel = testerUsernameRaw
                ? '@' + testerUsernameRaw
                : window.t('idLabel', { id: Number(tester.tester_id || 0) }, lang);
            const safeTesterUsernameInline = escapeInlineJsString(testerUsernameRaw);
            const safeDeleteNameInline = escapeInlineJsString(testerLabel);
            return `
                <div class="access-error-tester-row">
                    <div class="access-error-tester-main">
                        <div class="access-error-tester-name notranslate">${window.escapeHTML(testerLabel)}</div>
                        <div class="access-error-tester-meta">${window.escapeHTML(window.t(accessOverlayTesterMetaKey, {}, lang))}</div>
                    </div>
                    <div class="access-error-tester-actions">
                        <button type="button" class="btn btn-secondary" onclick="if(window.tg&&window.tg.HapticFeedback)window.tg.HapticFeedback.impactOccurred('light'); contactAccessTester('${safeTesterUsernameInline}'); event.stopPropagation();">${window.escapeHTML(window.t('accessOverlayWriteBtn', {}, lang))}</button>
                        <button type="button" class="btn" style="background: rgba(255,59,48,0.12); color:#ff6b63; border:1px solid rgba(255,59,48,0.35);" onclick="if(window.tg&&window.tg.HapticFeedback)window.tg.HapticFeedback.impactOccurred('medium'); deleteAccessTester(${project.id}, ${Number(tester.progress_id || 0)}, '${safeDeleteNameInline}'); event.stopPropagation();">${window.escapeHTML(window.t('accessOverlayDeleteBtn', {}, lang))}</button>
                    </div>
                    <div class="access-error-tester-hint">${window.escapeHTML(window.t('accessOverlayDeleteHint', {}, lang))}</div>
                </div>
            `;
        }).join('');
        const accessGuideUrl = isPaidAccessIssue
            ? 'https://t.me/googleplay_console_12testers/31/82650'
            : 'https://telegra.ph/Action-Required-Add-Testing-Group-to-Start-Closed-Testing-06-04';
        const accessOverlayTitleKey = isPaidAccessIssue ? 'accessOverlayPaidTitle' : 'accessOverlayTitle';
        const accessOverlayGuideLinkKey = isPaidAccessIssue ? 'accessOverlayPaidGuideLink' : 'accessOverlayGuideLink';
        const accessOverlayGuideHintKey = isPaidAccessIssue ? 'accessOverlayPaidGuideHint' : 'accessOverlayGuideHint';
        const accessOverlayHtml = hasAccessOverlay ? `
            <div class="access-error-overlay" onclick="event.stopPropagation();">
                <div class="access-error-panel" onclick="event.stopPropagation();">
                    <div class="access-error-head">
                        <span class="access-error-head__icon">!</span>
                        <div>
                            <div class="access-error-title">${window.escapeHTML(window.t(accessOverlayTitleKey, {}, lang))}</div>
                            <div class="access-error-subtitle">${window.escapeHTML(window.t(affectedCountKey, { count: affectedCount }, lang))}</div>
                        </div>
                    </div>
                    <div class="access-error-continuity">${window.escapeHTML(window.t('accessOverlayIntro', {}, lang))}</div>
                    <div class="access-error-deadline">
                        <span>⏳</span>
                        <strong>${window.escapeHTML(window.t('accessOverlayTesterCountdown', {
                            time_left: getIssueRemovalCountdownText((pendingIssueTesters.slice().sort(function(a, b) {
                                return String(a.issue_reported_at || '').localeCompare(String(b.issue_reported_at || ''));
                            })[0] || {}).issue_reported_at) || window.t('issueCountdownExpired', {}, lang)
                        }, lang))}</strong>
                    </div>
                    <a class="access-error-link" href="${accessGuideUrl}" onclick="event.stopPropagation(); window.open('${accessGuideUrl}', '_blank'); return false;">
                        <span class="access-error-link__icon">📖</span>
                        <span>
                            <strong>${window.escapeHTML(window.t(accessOverlayGuideLinkKey, {}, lang))}</strong>
                            <small>${window.escapeHTML(window.t(accessOverlayGuideHintKey, {}, lang))}</small>
                        </span>
                        <span class="access-error-link__arrow">›</span>
                    </a>
                    <details class="access-error-details">
                        <summary>${window.escapeHTML(window.t('accessOverlayDetailsSummary', {}, lang))}</summary>
                        <div class="access-error-details__body">
                            <p>${window.escapeHTML(window.t('accessOverlayRestrictionsIntro', {}, lang))}</p>
                            <ul>
                                <li>${window.escapeHTML(window.t('accessOverlayRestrictionTake', {}, lang))}</li>
                                <li>${window.escapeHTML(window.t('accessOverlayRestrictionInvite', {}, lang))}</li>
                                <li>${window.escapeHTML(window.t('accessOverlayRestrictionOffers', {}, lang))}</li>
                            </ul>
                            <div class="access-error-tester-list">${accessIssueRowsHtml}</div>
                        </div>
                    </details>
                    <div class="access-error-resolve-copy">${window.escapeHTML(window.t('accessOverlayResolveHint', {}, lang))}</div>
                    <div class="access-error-actions">
                        <button type="button" class="btn btn-primary" onclick="if(window.tg&&window.tg.HapticFeedback)window.tg.HapticFeedback.impactOccurred('light'); resolveAllAccessErrors(${project.id}, ${JSON.stringify(pendingIssueProgressIds)}); event.stopPropagation();">${window.escapeHTML(resolveAllLabel)}</button>
                    </div>
                </div>
            </div>
        ` : '';

        const visibilityBadge = (() => {
            let badges = '';

            const runIterationChip = buildRunIterationChip(project);
            if (runIterationChip) badges += runIterationChip;

            if (project.target_lang && project.target_lang !== 'ALL') {
                badges += getLangBadge(project.target_lang);
            }
            if (_isProjectSyncedSafe(project)) {
                // Fallback for legacy projects that may use purchased_protection_days instead of paid_protection_days
                const extraPaid = Number(project.paid_protection_days || project.purchased_protection_days || 0);
                const poolAmount = Number(project.protection_bust_pool || 0);
                const protectedText = (typeof window.formatProtectionBadgeLabel === 'function')
                    ? window.formatProtectionBadgeLabel(extraPaid, poolAmount, lang)
                    : (extraPaid > 0 ? ('+' + extraPaid + ' дней • ' + poolAmount + ' $BUST') : (window.t('ppcProtectedBadge', {}, lang) || '🛡 Защищён'));
                badges += `<span class="meta-chip accent-protection">${window.escapeHTML(protectedText)}</span>`;
            }

            return badges;
        })();

        const projectProgressHtml = (() => {
            if (!_isProjectSyncedSafe(project)) {
                const day = Math.min(platformDays, 14);
                const pct = Math.min(100, Math.round((day / 14) * 100));
                return `
                    <div class="progress-container" style="margin-bottom: 12px;">
                        <div class="progress-bar"><div class="progress-fill" style="width: ${pct}%;"></div></div>
                        <span>${t.progressLabel.replace('{day}', day)}</span>
                    </div>
                `;
            }

            const segments = [];
            for (let index = 1; index <= 14; index++) {
                segments.push(`<div class="grant-segment ${index <= Math.min(currentGoogleDay, 14) ? 'filled' : ''}"></div>`);
            }
            return `
                <div style="margin-bottom: 12px;">
                    <div class="grant-progress-container">${segments.join('')}</div>
                    <div style="display:flex; justify-content:space-between; margin-top:6px; font-size:12px;">
                        <span>${window.t('projectGoogleDayLabel', { day: currentGoogleDay })}</span>
                        <span onclick="window.showCustomAlert(window.t('platformDaysInfo'))" style="color:var(--hint-color); cursor:pointer;">[${platformDays}]</span>
                    </div>
                </div>
            `;
        })();

        const quotaSummaryHtml = (() => {
            const chips = [];
            const testers = activeRegularTesters;
            const mutualCount = testers.filter((tester) => String(tester.join_type || 'invite').toLowerCase() !== 'bounty').length;
            const bountyCount = testers.filter((tester) => String(tester.join_type || '').toLowerCase() === 'bounty').length;
            if (project.mode === 'mutual' || project.mode === 'hybrid') {
                chips.push(`<span class="card-summary-chip">${window.escapeHTML(window.t('mutualChipLabel', { current: mutualCount, target: project.limit_mutual || 0 }, lang))}</span>`);
            }
            if (project.mode === 'bounty' || project.mode === 'hybrid') {
                chips.push(`<span class="card-summary-chip accent-purple" style="cursor: pointer;" onclick="openContractEconomyModal(${project.id}); event.stopPropagation();">${window.escapeHTML(window.t('contractChipLabel', { current: bountyCount, target: project.limit_bounty || 0, price: formatUiAmount(project.bounty_per_tester || 0, 1) }, lang))}</span>`);
            }
            if (guestTesterCount > 0) {
                chips.push(`<span class="card-summary-chip accent-blue">👽 ${window.escapeHTML(window.t('projectGuestCountChip', { count: guestTesterCount }, lang))}</span>`);
            }
            if (!chips.length) return '';
            return `<div class="card-summary-chips" onclick="event.stopPropagation();">${chips.join('')}</div>`;
        })();

        const karmaBonusChipHtml = (() => {
            if (platformDays < 14 || activeRegularTesters.length < 5) return '';
            return `<button class="meta-chip accent-green" onclick="showToast('${escapeInlineJsString(t.deleteKarmaBonus)}')">${t.deleteKarmaBonusChip}</button>`;
        })();
        const hasSync = _isProjectSyncedSafe(project);
        const extraPaidDays = Number(project.paid_protection_days || project.purchased_protection_days || 0);
        const bufferHoursLeft = isPendingCompletion
            ? Math.min(48, Math.max(0, 48 - Number(project.consumed_pending_hours || 0)))
            : 0;

        /* ── Closed test dashboard: time, team, Google check-ins ── */
        const attractPeopleIconHtml = `
            <svg class="pc-cta__glyph" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="currentColor" d="M15 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zM6 10V7H4v3H1v2h3v3h2v-3h3v-2H6zm9 4c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/>
            </svg>`;
        const pingSlotHtml = `<span class="pc-ping-slot" data-pc-ping-slot="${project.id}"></span>`;
        const actionTimeIconHtml = '<img class="pc-action-btn__icon" src="./images/Icons/add-calendar-symbol-for-events-svgrepo-com.svg" alt="" aria-hidden="true">';
        const actionSyncIconHtml = '<img class="pc-action-btn__icon" src="./images/Icons/add-calendar-symbol-for-events-svgrepo-com.svg" alt="" aria-hidden="true">';

        let count_done = 0;
        let count_waiting = 0;
        allProjectTesters.forEach((tester) => {
            if (tester.is_left_soft) {
                return;
            }
            if (tester.is_guest_tester || tester.is_external) {
                var controlMeta = getExternalTesterControlMeta(tester);
                if (controlMeta.tone === 'green') {
                    count_done++;
                } else {
                    count_waiting++;
                }
            } else {
                if (tester.last_check_date === today) {
                    count_done++;
                } else {
                    count_waiting++;
                }
            }
        });

        const totalTesters = activeRegularTesters.length + guestTesters.length;
        const testerTargetCount = (project.mode === 'mutual' || project.mode === 'hybrid' ? Number(project.limit_mutual || 0) : 0)
            + (project.mode === 'bounty' || project.mode === 'hybrid' ? Number(project.limit_bounty || 0) : 0);

        const extraDaysRunning = extraPaidDays > 0 && !isPendingCompletion && (hasSync ? (platformDays > 14 || currentGoogleDay > 14) : platformDays > 14);
        const needSyncPrompt = phase !== 'live' && !hasSync && projectNeedsConsoleSync(project, { platformDays: platformDays });
        const closedTestStage = phase === 'live' ? 'live' : isPendingCompletion
            ? 'buffer'
            : extraDaysRunning
                ? 'extension'
                : hasSync
                    ? 'active'
                    : (needSyncPrompt ? 'need_sync' : 'recruiting');
        const closedTestStageLabel = closedTestStage === 'live' ? window.t('pipelinePhaseLive', {}, lang) : closedTestStage === 'buffer'
            ? window.t('pcStatusBuffer', {}, lang)
            : closedTestStage === 'extension'
                ? window.t('pcStatusExtension', {}, lang)
                : closedTestStage === 'active'
                    ? window.t('pcStatusActiveTest', {}, lang)
                    : closedTestStage === 'need_sync'
                        ? window.t('pcStatusNeedSync', {}, lang)
                        : window.t('pcStatusRecruiting', {}, lang);

        let dayMain;
        const isDayMainBuffer = isPendingCompletion;
        if (hasSync) {
            if (isPendingCompletion) {
                const consumedBufferHours = Number(project.consumed_pending_hours || 0);
                const bufferDaysElapsed = Math.min(2, Math.floor(consumedBufferHours / 24));
                const bufferedDay = Math.min(16, Math.max(14, Math.min(14, currentGoogleDay) + bufferDaysElapsed));
                dayMain = bufferedDay;
            } else {
                dayMain = Math.min(14, Math.max(1, currentGoogleDay));
            }
        } else {
            dayMain = platformDays;
        }

        const dayValClass = isDayMainBuffer
            ? 'pc-metric-day__value pc-metric-day__value--buffer'
            : 'pc-metric-day__value';
        const dayValueHtml = '<span class="' + dayValClass + '">' + window.escapeHTML(String(dayMain)) + '</span>'
            + (hasSync ? '<span class="pc-metric-day__total">/ 14</span>' : '');
        const isPaidDaysActive = extraPaidDays > 0 && !isPendingCompletion && (hasSync ? (platformDays > 14 || currentGoogleDay > 14) : platformDays > 14);
        const extensionClockDay = Math.max(Number(platformDays || 0), hasSync ? Number(currentGoogleDay || 0) : 0);
        const remainingPaidDays = extraPaidDays > 0
            ? Math.max(0, extraPaidDays - Math.max(0, extensionClockDay - 15))
            : 0;
        const remainingBufferHours = isPendingCompletion
            ? Math.max(0, Math.round(Number(bufferHoursLeft || 0)))
            : 0;

        const metricFooterPairHtml = function(label, value, valueStyle) {
            const styleAttr = valueStyle ? ' style="' + valueStyle + '"' : '';
            return window.escapeHTML(String(label || '')) +
                ' <span class="pc-metric-footer__value"' + styleAttr + '>' + window.escapeHTML(String(value || '')) + '</span>';
        };
        const totalDaysHtml = (function() {
            const n = Math.max(0, Math.floor(Number(platformDays) || 0));
            if (lang === 'ru') {
                const mod10 = n % 10;
                const mod100 = n % 100;
                let word = 'дней';
                if (mod100 < 11 || mod100 > 19) {
                    if (mod10 === 1) word = 'день';
                    else if (mod10 >= 2 && mod10 <= 4) word = 'дня';
                }
                return metricFooterPairHtml('Всего:', n + ' ' + word);
            }
            return metricFooterPairHtml('Total:', n + ' days');
        })();
        const termFooterHtml = hasSync
            ? '<span class="pc-metric-footer__line' + (isPaidDaysActive ? ' pc-metric-footer__line--paid' : '') + '">' + totalDaysHtml + '</span>'
            : '<span class="pc-metric-footer__line">' + window.escapeHTML(window.t('pcBufferLine', {}, lang)) + '</span>';

        const dailyMeta = getProjectDailyProgressMeta(project);
        const teamTesterCount = Math.max(totalTesters, Number(dailyMeta.totalTesters || 0));
        const testersToMinimum = Math.max(0, 12 - teamTesterCount);
        const testersMicrobarFillPercent = teamTesterCount >= 12
            ? 100
            : Math.max(teamTesterCount > 0 ? 8 : 0, Math.min(100, Math.round((teamTesterCount / 12) * 100)));
        const testersMicrobarOver = teamTesterCount > 12;
        const testersMicrobarHtml = `<div class="pc-testers-microbar" aria-hidden="true"><span class="pc-testers-microbar__fill${testersMicrobarOver ? ' is-over' : ''}" style="width: ${testersMicrobarFillPercent}%;"></span></div>`;
        const testersRingHtml = typeof buildProjectDailyProgressRingHtml === 'function'
            ? buildProjectDailyProgressRingHtml(project, { compactLabel: true })
            : '';
        const currentRegularTestersCount = activeRegularTesters.length;
        const remainingRecruitmentSlots = Math.max(0, testerTargetCount - currentRegularTestersCount);
        const isFullActivity = Number(dailyMeta.teamPercent || 0) >= 100;
        const activityLightning = isFullActivity ? '<span aria-hidden="true">⚡ </span>' : '';
        const valueStyle = 'color: ' + dailyMeta.teamActivityColor + '; font-weight: 700;';
        const dailyActivityHtml = '<span class="pc-metric-footer__line pc-daily-activity-line' + (isFullActivity ? ' is-complete' : '') + '">' +
            activityLightning +
            metricFooterPairHtml(
                window.t('pcMetricToday', {}, lang) || 'Сегодня',
                String(Number(dailyMeta.teamPercent || 0)) + '%',
                valueStyle
            ) +
            '</span>';

        const massInviteMeta = getProjectMassInviteMeta(project);
        const availableOfferCount = Math.max(0, Number(massInviteMeta.maxRecipients || 0));
        const inviteCtaLabel = availableOfferCount > 0
            ? window.t('pcInviteTestersWithCount', { count: availableOfferCount }, lang)
            : window.t('pcInviteTesters', {}, lang);
        const termBtnLabel = hasSync
            ? (window.t('pcRefreshAction', {}, lang) || 'Обновить')
            : (window.t('pcTermAction', {}, lang) || 'Срок');
        const actionSecondaryHtml = needSyncPrompt
            ? `<button type="button" class="pc-action-btn pc-action-btn--sync" onclick="openProtectionCenter(${project.id}); event.stopPropagation();">
                    ${actionSyncIconHtml}
                    <span>${window.escapeHTML(window.t('pcSyncAction', {}, lang))}</span>
               </button>`
            : `<button type="button" class="pc-action-btn pc-action-btn--term" onclick="${hasSync ? `openProtectionCenter(${project.id})` : `openProjectLifecycleModal(${project.id})`}; event.stopPropagation();">
                    ${actionTimeIconHtml}
                    <span>${window.escapeHTML(termBtnLabel)}</span>
               </button>`;

        let closedTestStageExtraHtml = '';
        if (closedTestStage === 'extension' && remainingPaidDays > 0) {
            closedTestStageExtraHtml = ' <span class="pc-stage-badge__extra">' +
                window.escapeHTML('+' + remainingPaidDays + ' ' + extraDaysUnitLabel(remainingPaidDays)) +
                '</span>';
        } else if (closedTestStage === 'buffer') {
            closedTestStageExtraHtml = ' <span class="pc-stage-badge__extra">' +
                window.escapeHTML('+' + remainingBufferHours + (lang === 'en' ? 'h' : 'ч')) +
                '</span>';
        } else if (closedTestStage === 'active') {
            const todayActiveCount = Math.max(0, Number(dailyMeta.todayDone || 0));
            const todayWord = window.t('pcStatusActiveToday', {}, lang) || (lang === 'en' ? 'today' : 'сегодня');
            closedTestStageExtraHtml = ' <span class="pc-stage-badge__sep">·</span> ' +
                '<span class="pc-stage-badge__meta">' + window.escapeHTML(todayWord) + '</span> ' +
                '<span class="pc-stage-badge__count">' + window.escapeHTML(String(todayActiveCount) + '/' + String(teamTesterCount)) + '</span>';
        } else if (closedTestStage === 'recruiting' && testersToMinimum > 0) {
            const minWord = window.t('pcStatusRecruitingMinimum', {}, lang) || (lang === 'en' ? 'Minimum' : 'Минимум');
            closedTestStageExtraHtml = ' <span class="pc-stage-badge__sep">·</span> ' +
                '<span class="pc-stage-badge__meta">' + window.escapeHTML(minWord) + '</span> ' +
                '<span class="pc-stage-badge__count">' + window.escapeHTML('+' + String(testersToMinimum)) + '</span>';
        }
        const closedTestStageHtml = window.escapeHTML(closedTestStageLabel) + closedTestStageExtraHtml;
        const recruitExpandedVal = localStorage.getItem('project_recruit_expanded_' + project.id);
        const isRecruitExpanded = recruitExpandedVal === 'true';
        const recruitToggleTitle = (typeof lang !== 'undefined' && lang === 'ru')
            ? (isRecruitExpanded ? 'Свернуть структуру набора' : 'Развернуть структуру набора')
            : (isRecruitExpanded ? 'Collapse recruitment breakdown' : 'Expand recruitment breakdown');
        const dayLifecycleAria = window.escapeHTML(window.t('pcLifecycleTitle', {}, lang) || 'Жизненный цикл проекта');
        const recruitToggleAria = window.escapeHTML(recruitToggleTitle);
        const testersValueClass = 'pc-metric-team__value';

        const stageBadgeHtml = needSyncPrompt
            ? `<button type="button" class="pc-stage-badge pc-stage-badge--${closedTestStage}" onclick="event.stopPropagation(); openProtectionCenter(${project.id});" title="${window.escapeHTML(window.t('pcSyncAction', {}, lang))}">${closedTestStageHtml}</button>`
            : `<button type="button" class="pc-stage-badge pc-stage-badge--${closedTestStage}" onclick="event.stopPropagation(); openProjectLifecycleModal(${project.id}, event);" title="${dayLifecycleAria}">${closedTestStageHtml}</button>`;

        const stateBlockHtml = `
                <div class="pc-metrics-grid${isRecruitExpanded ? ' is-recruit-expanded' : ''}" id="project-metrics-${project.id}">
                    <section class="pc-metric-card pc-metric-card--term">
                        <div class="pc-metric-title">${window.escapeHTML(window.t('pcDayWord', {}, lang))}</div>
                        <button type="button" class="pc-metric-num-btn pc-metric-main pc-metric-day" onclick="openProjectLifecycleModal(${project.id}, event); event.stopPropagation();" aria-label="${dayLifecycleAria}">
                            ${dayValueHtml}
                        </button>
                        <div class="pc-metric-footer">${termFooterHtml}</div>
                    </section>
                    <section class="pc-metric-card pc-metric-card--testers">
                        <div class="pc-metric-title">${window.escapeHTML(window.t(phase === 'live' ? 'liveUsersLabel' : 'pcTestersShortLabel', {}, lang))}</div>
                        <button type="button" class="pc-metric-num-btn pc-metric-main" onclick="toggleProjectRecruitDetails(${project.id}, event);" aria-expanded="${isRecruitExpanded ? 'true' : 'false'}" aria-label="${recruitToggleAria}" title="${recruitToggleAria}">
                            <span class="${testersValueClass}">${window.escapeHTML(String(teamTesterCount))}</span>
                            ${testersMicrobarHtml}
                        </button>
                        <div class="pc-metric-footer">
                            <button type="button" class="pc-metric-footer__line pc-recruit-toggle-btn" onclick="toggleProjectRecruitDetails(${project.id}, event);" aria-expanded="${isRecruitExpanded ? 'true' : 'false'}" title="${window.escapeHTML(recruitToggleTitle)}">
                                ${metricFooterPairHtml(
                                    lang === 'ru' ? 'Набор:' : 'Recruiting:',
                                    lang === 'ru' ? (remainingRecruitmentSlots + ' чел.') : String(remainingRecruitmentSlots)
                                )}
                                <svg class="pc-recruit-toggle-chevron" viewBox="0 0 12 12" width="8" height="8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 4.5L6 8L9.5 4.5"/></svg>
                            </button>
                        </div>
                    </section>
                    <section class="pc-metric-card pc-metric-card--google">
                        <div class="pc-metric-title">${window.escapeHTML(window.t('pcActivityWord', {}, lang) || 'Активность')}</div>
                        <div class="pc-metric-ring">${testersRingHtml}</div>
                        <div class="pc-metric-footer">${dailyActivityHtml}</div>
                    </section>
                    <div class="pc-metrics-recruit" id="project-metrics-recruit-${project.id}">
                        <div class="pc-metrics-recruit__inner">
                            ${buildProjectRecruitBreakdownHtml(project)}
                        </div>
                    </div>
                    ${window.ProjectParameters ? window.ProjectParameters.build(project) : ''}
                </div>
        `;

        const actionBarHtml = `
            <div class="pc-action-bar${needSyncPrompt ? ' is-sync-required' : ''}">
                <button type="button" class="pc-action-btn pc-action-btn--invite" onclick="openAttractTestersSheet(${project.id}); event.stopPropagation();">
                    ${attractPeopleIconHtml}
                    <span>${window.escapeHTML(inviteCtaLabel)}</span>
                </button>
                ${actionSecondaryHtml}
            </div>
        `;

        /* ── Block 4: collapsed summary of the full tester roster ── */
        const allTestersRowHtml = (() => {
            if (!allProjectTesters.length) return '';
            const parts = [];
            if (count_done > 0) {
                parts.push(`<span><span class="is-ok">${window.escapeHTML(String(count_done))}</span> ${window.escapeHTML(window.t('pcSummaryTodaySuffix', {}, lang))}</span>`);
            }
            if (attentionCount > 0) {
                parts.push(`<span><span class="is-warn">${window.escapeHTML(String(attentionCount))}</span> ${window.escapeHTML(window.t('pcSummaryNeedsAttentionSuffix', {}, lang))}</span>`);
            }
            if (mutualDebtCount > 0) {
                parts.push(`<span><span class="is-debt">${window.escapeHTML(String(mutualDebtCount))}</span> ${window.escapeHTML(window.t('pcSummaryMutualDebtSuffix', {}, lang))}</span>`);
            }
            if (brokenLinkCount > 0) {
                parts.push(`<span><span class="is-broken">${window.escapeHTML(String(brokenLinkCount))}</span> ${window.escapeHTML(window.t('pcSummaryBrokenLinksSuffix', {}, lang))}</span>`);
            }
            const summary = parts.length
                ? `<span class="pc-alltesters__summary">${parts.join(' · ')}</span>`
                : `<span class="pc-alltesters__summary">${window.escapeHTML(window.t('pcAllTestersHint', {}, lang))}</span>`;
            return `
                <button type="button" class="pc-alltesters" onclick="toggleProjectTestersList(${project.id}, event)">
                    <span class="pc-alltesters__mark" aria-hidden="true">👥</span>
                    <span class="pc-alltesters__body">
                        <span class="pc-alltesters__title">${window.escapeHTML(window.t(phase === 'live' ? 'liveAllUsersLabel' : 'pcAllTestersTitle', {}, lang))}<span class="pc-alltesters__count">${window.escapeHTML(String(totalTesters))}</span></span>
                        ${summary}
                    </span>
                    <span class="pc-alltesters__chev${isTestersCollapsed ? '' : ' is-open'}" aria-hidden="true">›</span>
                </button>
            `;
        })();

        /* Footer chips: guest and language chips are now in pc-action-footer */

        // With no testers yet the activity workspace has nothing to show, so the
        // notification block takes its slot instead of rendering an empty section.
        const proofPingState = (window.ProofPing && window.ProofPing.stateFor(project)) || 'mini';
        const proofPingHtml = (window.ProofPing && window.ProofPing.blockHtml(project)) || '';
        const buildLiveTodaySection = function () {
            return ((phase === 'live' || proofPingState !== 'expanded') && typeof window.ProjectToday !== 'undefined' && window.ProjectToday)
                ? window.ProjectToday.buildSection(project)
                : '';
        };
        const todaySectionHtml = deferLiveTeam ? '' : buildLiveTodaySection();

        const controlPendingToday = activeRegularTesters.filter((tester) => {
            return !tester.is_left_soft
                && isMandatoryScreenshotDay(Number(tester.testing_days || 0))
                && tester.last_check_date !== today;
        }).length;
        const cardRequiresAttention = requiresAttention || controlPendingToday > 0;

        const visibilityMeta = getProjectVisibilityMeta(project);
        const visibilitySubText = (() => {
            if (visibilityMeta.mode === 'isolated') return window.t('settingsVisibilityIsolated', {}, lang) || 'Полная изоляция';
            if (visibilityMeta.mode === 'hidden_manual') return window.t('settingsVisibilityPrivate', {}, lang) || 'Скрыто из Маркета';
            return window.t('settingsVisibilityPublic', {}, lang) || 'Публичный';
        })();
        const visibilitySvg = (() => {
            if (visibilityMeta.mode === 'isolated') {
                return '<svg class="pc-quick-icon-svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>';
            }
            if (visibilityMeta.mode === 'hidden_manual') {
                return '<svg class="pc-quick-icon-svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>';
            }
            return '<svg class="pc-quick-icon-svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>';
        })();
        const proofPingEnabled = window.ProofPing
            ? window.ProofPing.isEnabled(project)
            : (project.proof_ping_enabled !== false);
        const notificationIconSrc = proofPingEnabled
            ? './images/Icons/notification-new-svgrepo-com.svg'
            : './images/Icons/notification-off-svgrepo-com.svg';
        const notificationState = window.t(
            proofPingEnabled ? 'pcQuickSettingsNotificationsOn' : 'pcQuickSettingsNotificationsOff',
            {},
            lang
        ) || (proofPingEnabled ? 'Включены' : 'Выключены');
        const quickSettingsMeta = window.t('pcQuickSettingsMeta', {
            id: Number(project.id || project.app_id || 0),
            run: Math.max(1, Number(project.run_iteration || 1)),
        }, lang) || ('ID: ' + Number(project.id || project.app_id || 0) + ' · Run #' + Math.max(1, Number(project.run_iteration || 1)));

        const buildRosterHeaderHtml = function () {
            return leftSoftCount > 0 || guestTesters.length > 0 ? `<div class="testers-title-row" style="display: flex; align-items: center; gap: 6px; margin-bottom: 8px;">
                            <div class="testers-title">${window.escapeHTML(phase === 'live' ? window.t('liveUsersLabel', {}, lang) : t.testersList)}${leftSoftCount > 0 ? `<span class="testers-count-delta" title="${window.escapeHTML(window.t('testerLeftSoftCountHint', { count: leftSoftCount }, lang))}">−${window.escapeHTML(String(leftSoftCount))}</span>` : ''}${guestTesters.length > 0 ? `<span class="testers-breakdown">${window.escapeHTML(String(activeRegularTesters.length))}+${window.escapeHTML(String(guestTesters.length))}</span>` : ''}</div>
                        </div>` : '';
        };
        card.innerHTML = `
            <section class="pc-state-unified">
            <div class="card-header" onclick="toggleProjectSettingsDrawer(${project.id}, event)" style="cursor: pointer; user-select: none;">
                <div class="project-avatar-container">
                    ${renderIcon(project.name || window.t('unknownLabel', {}, lang), project.icon_url)}
                    <div class="project-visibility-badge-overlay ${visibilityMeta.mode}" onclick="openVisibilityModeModal(${project.id}, event)">
                        ${visibilityMeta.buttonIcon}
                    </div>
                </div>
                <div class="card-info">
                    <div class="card-title notranslate" title="${safeProjectName}">${safeProjectName}</div>
                    <div class="card-subtitle notranslate${phase === 'live' ? ' card-subtitle--live' : ''}">${phase === 'live' ? (liveWorkspace ? '<span class="lws-stage">Live</span>' : '') + window.LiveProjectControl.statusHTML(project) : stageBadgeHtml}</div>
                </div>
                <div class="project-header-actions${phase === 'live' ? ' project-header-actions--live' : ''}">
                    ${liveWorkspace ? `<button type="button" class="lws-header-guide" data-lm-learn aria-label="${window.escapeHTML(window.t('pulseLearnFull', {}, lang) || 'Справочник')}" title="${window.escapeHTML(window.t('lmGuide', {}, lang) || 'Справочник')}" onclick="event.stopPropagation();"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 0 1 4.7 1c0 1.7-2.3 2.1-2.3 3.4"/><circle cx="12" cy="17.2" r="0.6" fill="currentColor"/></svg></button>` : ''}
                    <button type="button" class="project-icon-btn" aria-label="${window.escapeHTML(window.t('pcQuickSettingsTitle', {}, lang) || 'Быстрые настройки проекта')}" onclick="event.stopPropagation(); toggleProjectSettingsDrawer(${project.id}, event)">
                        <img class="project-icon-btn__glyph project-icon-btn__glyph--asset" src="./images/Icons/settings-svgrepo-com.svg" alt="" aria-hidden="true">
                    </button>
                </div>
            </div>
            
            <div id="settings-drawer-${project.id}" class="project-settings-drawer" onclick="event.stopPropagation();">
                <div class="project-settings-drawer__inner">
                    <section class="pc-quick-settings" aria-label="${window.escapeHTML(window.t('pcQuickSettingsTitle', {}, lang) || 'Быстрые настройки проекта')}">
                        <div class="pc-quick-settings__head">
                            <span class="pc-quick-settings__title">${window.escapeHTML(window.t('pcQuickSettingsTitle', {}, lang) || 'Быстрые настройки проекта')}</span>
                            <span class="pc-quick-settings__meta">${window.escapeHTML(quickSettingsMeta)}</span>
                        </div>
                        <div class="pc-quick-settings__grid">
                            ${phase === 'live' ? `
                                <button type="button" class="pc-quick-tile" data-live-passport="${project.id}" onclick="openPlayStorePassport(${project.id}, event)">
                                    <span class="pc-quick-tile__icon" aria-hidden="true">${ProjectParameters.icon('document')}</span>
                                    <span class="pc-quick-tile__copy">
                                        <span class="pc-quick-tile__label">${window.escapeHTML(window.t('pcLivePassport', {}, lang))}</span>
                                        <span class="pc-quick-tile__value" data-live-passport-status>${window.escapeHTML(window.t(!project.play_store_raw ? 'pcLivePassportPending' : !project.play_store_synced_at ? 'pcLivePassportSynced' : (Date.now()-Date.parse(project.play_store_synced_at)<86400000 ? 'lcardUpdatedToday' : 'lcardUpdatedAgo'), {n: Math.max(0, Math.floor((Date.now()-Date.parse(project.play_store_synced_at))/86400000))}, lang))}</span>
                                    </span>
                                </button>
                                ${window.LiveTopic ? LiveTopic.quickTile(project.id) : ''}
                                <button type="button" class="pc-quick-tile" data-pf-route="${project.id}"><span class="pc-quick-tile__icon" aria-hidden="true">${ProjectParameters.icon('chat')}</span><span class="pc-quick-tile__copy"><span class="pc-quick-tile__label">${window.escapeHTML(window.t('lcardTelegramTopics',{},lang))}</span><span class="pc-quick-tile__value" data-pf-route-status="${project.id}">${window.escapeHTML(window.t(ProjectFeedback.cachedSettings(project.id)?.telegram?.chat_id?'lcardChatConnected':'lcardChatMissing',{},lang))}</span></span></button>
                            ` : ''}
                            <button type="button" class="pc-quick-tile pc-quick-tile--visibility" onclick="openVisibilityModeModal(${project.id}, event)">
                                <span class="pc-quick-tile__icon pc-quick-tile__icon--visibility" aria-hidden="true">${visibilitySvg}</span>
                                <span class="pc-quick-tile__copy">
                                    <span class="pc-quick-tile__label">${window.escapeHTML(window.t('settingsVisibilityTitle', {}, lang) || 'Видимость')}</span>
                                    <span class="pc-quick-tile__value">${window.escapeHTML(visibilitySubText)}</span>
                                </span>
                                <svg class="pc-quick-tile__chevron" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"></polyline></svg>
                            </button>
                            <div class="pc-quick-tile pc-quick-tile--notifications ${proofPingEnabled ? 'is-on' : 'is-off'}" data-pc-ping-drawer="${project.id}">
                                <button type="button" class="pc-quick-tile__icon pc-quick-tile__icon--notifications pc-quick-tile__explain" aria-haspopup="dialog" aria-expanded="false" aria-controls="proof-ping-explain" aria-label="${window.escapeHTML(window.t('pcPingExplainAria', {}, lang) || 'Что это за уведомления')}" onclick="event.stopPropagation(); pcProofPingOpenExplain(${project.id}, event)">
                                    ${ProjectParameters.icon('bell')}
                                </button>
                                <button type="button" class="pc-quick-tile__toggle" role="switch" aria-checked="${proofPingEnabled ? 'true' : 'false'}" aria-pressed="${proofPingEnabled ? 'true' : 'false'}" aria-label="${window.escapeHTML(window.t('pcPingToggleAria', {}, lang) || 'Уведомления о скриншотах контрольного дня')}" onclick="event.stopPropagation(); pcProofPingToggleDot(${project.id}, this)">
                                    <span class="pc-quick-tile__copy">
                                        <span class="pc-quick-tile__label">${window.escapeHTML(window.t('pcPingTitle', {}, lang) || 'Уведомления')}</span>
                                        <span class="pc-quick-tile__value pc-quick-tile__value--ping ${proofPingEnabled ? 'is-on' : 'is-off'}" data-pc-ping-drawer-status="${project.id}">${window.escapeHTML(notificationState)}</span>
                                    </span>
                                </button>
                            </div>
                        </div>
                        <div class="pc-quick-settings__actions">
                            <button type="button" class="pc-quick-action" onclick="openEditModal(${project.id}); toggleProjectSettingsDrawer(${project.id}, event);">
                                <span class="pc-quick-tile__icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg></span>
                                <span>${window.escapeHTML(window.t('pcQuickSettingsEdit', {}, lang) || 'Изменить')}</span>
                            </button>
                            <button type="button" class="pc-quick-action pc-quick-action--archive" onclick="openDeleteModal(${project.id}); toggleProjectSettingsDrawer(${project.id}, event);">
                                <span class="pc-quick-tile__icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="21 8 21 21 3 21 3 8"></polyline><rect x="1" y="3" width="22" height="5"></rect><line x1="10" y1="12" x2="14" y2="12"></line></svg></span>
                                <span>${window.escapeHTML(window.t('pcQuickSettingsArchive', {}, lang) || 'В архив')}</span>
                            </button>
                        </div>
                    </section>
                </div>
            </div>

            ${accessOverlayHtml}

            ${visibilityMeta.hint ? `<div class="visibility-hint ${visibilityMeta.mode === 'isolated' ? 'is-critical' : ''}">${window.escapeHTML(visibilityMeta.hint)}</div>` : ''}
            ${phase === 'live' && window.LiveProjectMetrics ? `<div id="lws-metrics-${Number(project.id)}" class="live-metrics-slot" data-app-id="${Number(project.id)}">${window.LiveProjectMetrics.render(project, false, { collapsed: isCollapsed })}</div>` : stateBlockHtml}
            ${liveWorkspace ? liveWorkspace.navigation(project) : ''}
            ${phase === 'live' && window.LiveCampaigns ? window.LiveCampaigns.build(project) : ''}
            <div class="pc-team-collapsed-slot">${typeof window.buildProjectTeamCollapsedBar === 'function' ? window.buildProjectTeamCollapsedBar(project) : ''}</div>
            <div class="pc-results-collapsed-slot">${typeof window.buildProjectResultsCollapsed === 'function' ? window.buildProjectResultsCollapsed(project) : ''}</div>
            </section>

            <!-- DASHBOARD BODY (hidden when card is collapsed) -->
            <div class="pc-dashboard-body">
                ${phase === 'live' ? '' : proofPingHtml}
                ${liveWorkspace ? `<div id="lws-team-${Number(project.id)}" data-lws-team${deferLiveTeam ? ' data-lws-team-deferred' : ''}>${todaySectionHtml}</div>` : todaySectionHtml}
                <div class="pc-results-block-slot"${liveWorkspace ? ` id="lws-results-${Number(project.id)}" data-lws-results-deferred` : ''}>${!liveWorkspace && typeof window.buildProjectResultsBlock === 'function' ? window.buildProjectResultsBlock(project) : ''}</div>

                <div id="pc-roster-source-${project.id}" class="pc-roster-source"${deferLiveTeam ? ' data-lws-roster-deferred' : ''} hidden>
                    <div class="testers-section">
                        ${deferLiveTeam ? '' : buildRosterHeaderHtml() + testersHtml}
                    </div>
                </div>

                ${phase === 'live' ? '' : actionBarHtml}
                ${phase !== 'live' && platformDays >= 15 ? `
                    <button type="button" class="pc-finish-link" onclick="openDeleteModal(${project.id}); event.stopPropagation();">
                        ${window.escapeHTML(window.t('pcFinishTestingLink', {}, lang))}
                    </button>
                ` : ''}
            </div>

            ${liveWorkspace ? liveWorkspace.foldButton(project.id, isCollapsed, cardRequiresAttention) : `<div class="card-footer pc-collapse-handle" onclick="toggleProjectCard(${project.id}, event)">
                <div class="card-expand-handle-circle">
                    <span class="card-expand-chevron ${isCollapsed ? 'is-collapsed' : ''}">
                        <svg width="10" height="6" viewBox="0 0 10 6" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M1 1L5 5L9 1" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                    </span>
                    ${cardRequiresAttention ? `<div class="footer-notification-dot"></div>` : ''}
                </div>
            </div>
            `}
        `;
        if (window.ProofPing) {
            const pingSlot = card.querySelector('[data-pc-ping-slot="' + project.id + '"]');
            if (pingSlot && !pingSlot.querySelector('.pc-ping-mini')) pingSlot.innerHTML = window.ProofPing.miniHtml(project);
        }
        card.classList.add('pc-ping-state-' + proofPingState);
        if (proofPingState === 'mini') card.classList.add('pc-ping-is-mini');
        if (proofPingState === 'expanded') card.classList.add('pc-ping-is-expanded');
        if (proofPingState === 'compact') card.classList.add('pc-ping-is-compact');
        (cardParent || container).appendChild(card);
        requestAnimationFrame(function () {
            fitClosedTestAttractButton(card.querySelector('.pc-cta--testers'));
        });
        if (deferLiveTeam) {
            card._hydrateLiveTeam = function () {
                const rosterSource = card.querySelector('#pc-roster-source-' + project.id);
                const rosterSection = rosterSource && rosterSource.querySelector('.testers-section');
                if (rosterSection) {
                    const built = buildTestersMarkup();
                    rosterSection.innerHTML = buildRosterHeaderHtml() + built.testersHtml;
                    rosterSource.removeAttribute('data-lws-roster-deferred');
                }
                const teamSlot = card.querySelector('#lws-team-' + project.id);
                if (teamSlot) {
                    teamSlot.innerHTML = buildLiveTodaySection();
                    teamSlot.removeAttribute('data-lws-team-deferred');
                }
                if (window.ProjectToday) window.ProjectToday.mount(card, project);
                card._hydrateLiveTeam = null;
            };
        }
        if (liveWorkspace) liveWorkspace.mount(card, project);
        if (phase === 'live' && window.LiveProjectMetrics) window.LiveProjectMetrics.mount(card, project);
        if (phase === 'live' && window.LiveCampaigns) window.LiveCampaigns.mount(card, project);
        if (!deferLiveTeam && window.ProjectToday) window.ProjectToday.mount(card, project);
        } catch (e) {
            console.error('Project card render error:', e);
            if (window.reportSystemError) window.reportSystemError('renderProjects: ' + e.message, e.stack);
        }
    });

    // ── Pipeline: moderation section (between testing and live) ──
    if (typeof renderModerationSection === 'function') {
        renderModerationSection(container, moderationProjects);
    }
    if (!document.getElementById('pipeline-section-moderation')) {
        const moderationAnchor = document.createElement('div');
        moderationAnchor.id = 'pipeline-section-moderation';
        moderationAnchor.className = 'pipeline-section pipeline-section--empty';
        container.appendChild(moderationAnchor);
    }

    if (liveSection) {
        container.appendChild(liveSection);
    } else {
        const liveAnchor = document.createElement('div');
        liveAnchor.id = 'pipeline-section-live';
        liveAnchor.className = 'pipeline-section pipeline-section--empty';
        container.appendChild(liveAnchor);
    }

    if (typeof updatePipelineHeader === 'function') updatePipelineHeader();
    openSettingsDrawerIds.forEach(function(projectId) {
        const drawer = document.getElementById('settings-drawer-' + projectId);
        if (drawer) drawer.classList.add('active');
    });
    if (typeof window.updateProjectsRefreshUi === 'function') {
        window.updateProjectsRefreshUi();
    }
    if (typeof window.markProjectsViewClean === 'function') {
        window.markProjectsViewClean();
    }
    restoreProjectViewportAnchor(viewportAnchor);
    if (liveFocusCard) {
        const nextCard = document.getElementById(liveFocusCard);
        const nextControl = Array.from(nextCard?.querySelectorAll('[data-lws-fold],[data-lws-open]') || [])
            .find(button => button.dataset.lwsOpen === liveFocusArea);
        nextControl?.focus({preventScroll:true});
    }
    if (window.ProofPing) window.ProofPing.syncMasterSwitch();
    if(window.LiveProjectAdd)LiveProjectAdd.mount();
}

function openOvertimeModal(appId, event) {
    if (event) {
        event.preventDefault();
        event.stopPropagation();
    }
    const test = myTests.find((item) => item.id === appId);
    if (!test) return;
    _overtimeTest = test;
    const timelineMeta = getTestingTimelineMeta(test);
    const finishDateText = timelineMeta.finishDate.toLocaleDateString(lang === 'ru' ? 'ru-RU' : 'en-US');

    const isSynced = _isProjectSyncedSafe(test);
    const message = isSynced
        ? t.overtimeScenarioB
            .replace('{day}', String(test.google_sync_day || 0))
            .replace('{message}', test.sync_message || '-')
        : t.overtimeScenarioA;
    const extra = isSynced
        ? '\n\n' + window.t('overtimeExtendedNotice', {
            count: Math.max(0, timelineMeta.projectDaysLeft),
            date: finishDateText
        }, lang)
        : '\n\n' + window.t('overtimeRewardsSafeNotice', {}, lang);
    document.getElementById('t-overtimeModalText').innerText = message + extra;
    document.getElementById('overtime-modal').classList.add('active');
}

function closeOvertimeModal(event) {
    if (event && event.target !== document.getElementById('overtime-modal')) return;
    document.getElementById('overtime-modal').classList.remove('active');
    _overtimeTest = null;
}

function overtimeContactOwner() {
    if (!_overtimeTest || !_overtimeTest.owner_username) return;
    openTelegramProfile(_overtimeTest.owner_username);
}

function openKickTesterModal(appId, testerId, event, options) {
    if (typeof window.openTerminationSheet === 'function') {
        if (event && typeof event === 'object' && !event.preventDefault && (event.forceUnlink != null || event.unlinkReciprocal != null)) {
            options = event;
            event = null;
        }
        options = options || {};
        if (event) {
            event.preventDefault();
            event.stopPropagation();
        }
        var project = (myProjects || []).find(function(item) { return Number(item.id) === Number(appId); });
        var tester = project ? (project.testers || []).find(function(candidate) { return Number(candidate.tester_id) === Number(testerId); }) : null;
        return window.openTerminationSheet({
            mode: 'kick',
            appId: Number(appId || 0),
            projectId: Number(appId || 0),
            testerId: Number(testerId || 0),
            isLive: !!(tester && (tester.is_live_tester || tester.connection_type === 'live' || tester.live_bridge)),
            joinType: (tester && tester.join_type) || options.joinType || 'invite',
            testerUsername: (tester && tester.username) || options.testerUsername || '',
            testerFullName: (tester && tester.full_name) || options.testerFullName || '',
            forceUnlink: options.forceUnlink === true,
            unlinkReciprocal: options.unlinkReciprocal,
        });
    }
    console.warn('openTerminationSheet is not available');
}

function closeKickTesterModal(event) {
    if (typeof window.closeTerminationSheet === 'function') {
        return window.closeTerminationSheet(event);
    }
}

function toggleKickReasonOther() {
    if (typeof window.toggleTermUnlinkHint === 'function') {
        // reason note always visible in unified sheet
    }
    var other = document.getElementById('term-reason-other') || document.getElementById('kick-reason-other');
    if (other) other.style.display = 'block';
}

function toggleKickUnlinkHint() {
    if (typeof window.toggleTermUnlinkHint === 'function') {
        return window.toggleTermUnlinkHint();
    }
}


// ─────────────────────────────────────────────────────────────────────────────
// PROJECT PROTECTION CENTER — Full-Screen View
// Replaces the old sync-modal popup with a full-screen slide-in view.
// ─────────────────────────────────────────────────────────────────────────────

// Pricing table: index = extra paid days (1–8), value = cumulative $BUST cost
const _PPC_PRICING = [0, 50, 120, 210, 320, 450, 600, 770, 960];

/**
 * Formats a Date object to "DD MMM, HH:MM" or relative "TODAY/TOMORROW at HH:MM"
 * @param {Date} date - date to format
 * @param {string} lang - language code ('ru' or others)
 * @returns {string} formatted date string
 */
function formatArchiveDate(date, lang, dateOnly = false) {
    if (!date || Number.isNaN(date.getTime())) return '';
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    const targetDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const timeStr = `${hours}:${minutes}`;
    
    if (targetDate.getTime() === today.getTime()) {
        return dateOnly
            ? (lang === 'ru' ? 'СЕГОДНЯ' : 'TODAY')
            : (lang === 'ru' ? `СЕГОДНЯ в ${timeStr}` : `TODAY at ${timeStr}`);
    } else if (targetDate.getTime() === tomorrow.getTime()) {
        return dateOnly
            ? (lang === 'ru' ? 'ЗАВТРА' : 'TOMORROW')
            : (lang === 'ru' ? `ЗАВТРА в ${timeStr}` : `TOMORROW at ${timeStr}`);
    } else {
        const day = date.getDate();
        let monthStr = '';
        if (lang === 'ru') {
            const monthsRu = ['янв.', 'фев.', 'мар.', 'апр.', 'мая', 'июн.', 'июл.', 'авг.', 'сен.', 'окт.', 'ноя.', 'дек.'];
            monthStr = monthsRu[date.getMonth()];
            return dateOnly ? `${day} ${monthStr}` : `${day} ${monthStr}, ${timeStr}`;
        } else {
            const monthsEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
            monthStr = monthsEn[date.getMonth()];
            return dateOnly ? `${day} ${monthStr}` : `${day} ${monthStr}, ${timeStr}`;
        }
    }
}

/**
 * Switch tabs in the Project Protection Center tabbed card.
 * Handles styling toggles and content visibility.
 */
function _ppcSwitchTab(btn, tabName) {
    const section = btn.closest('.ppc-center-section');
    if (!section) return;

    // Toggle active button class
    section.querySelectorAll('.ppc-tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    // Toggle tab content visibility
    const rewardContent = section.querySelector('.reward-content');
    const bufferContent = section.querySelector('.buffer-content');

    if (tabName === 'reward') {
        if (rewardContent) rewardContent.style.display = 'block';
        if (bufferContent) bufferContent.style.display = 'none';
        section.classList.remove('tab-buffer');
        section.classList.add('tab-reward');
    } else {
        if (rewardContent) rewardContent.style.display = 'none';
        if (bufferContent) bufferContent.style.display = 'block';
        section.classList.remove('tab-reward');
        section.classList.add('tab-buffer');
    }
}
window._ppcSwitchTab = _ppcSwitchTab;

/**
 * Calculates the $BUST cost for the protection gap.
 * @param {number} gapDays - (platformDay - googleDay), already clamped to 0-10
 * @param {number} alreadyPaidDays - days already covered by paid protection
 * @returns {number} $BUST cost (0 if within free buffer)
 */
function _calcProtectionCost(gapDays, alreadyPaidDays) {
    // Gap 0-2: free Pending Release buffer
    const extraDays = Math.max(0, gapDays - 2);
    if (extraDays <= 0) return 0;
    const targetLevel = Math.min(8, extraDays);
    const currentLevel = Math.min(8, Math.max(0, alreadyPaidDays || 0));
    if (targetLevel <= currentLevel) return 0;
    return _PPC_PRICING[targetLevel] - _PPC_PRICING[currentLevel];
}

/**
 * Geometry of the free Safety Buffer on the PPC slider.
 * Home slot = [platformDay − remainingDays … platformDay].
 * - thumb left of home: solid amber tail glued to the thumb
 * - thumb inside home: muted under green / solid after thumb
 * - thumb right of platform day: muted amber rides under the green tip
 */
function _ppcBufferGeometry(googleDay, platformDay, remainingBufferHours, sliderMin, sliderMax) {
    const sliderRange = sliderMax - sliderMin;
    const dayToFraction = (day) => sliderRange > 0
        ? Math.max(0, Math.min(1, (day - sliderMin) / sliderRange))
        : 1;

    const remainingDays = Math.max(0, remainingBufferHours / 24);
    if (remainingDays < 0.001 || sliderRange <= 0) {
        return { visible: false, attached: false, startF: 0, endF: 0, revealPct: 100 };
    }

    const homeStart = platformDay - remainingDays;
    const homeEnd = platformDay;
    let bandStart;
    let bandEnd;
    let revealPct;
    let attached = false;

    if (googleDay + 1e-9 >= homeEnd) {
        // Past platform day to the right — muted buffer follows the thumb
        bandStart = googleDay - remainingDays;
        bandEnd = googleDay;
        revealPct = 100;
    } else if (googleDay + 1e-9 >= homeStart) {
        bandStart = homeStart;
        bandEnd = homeEnd;
        const span = bandEnd - bandStart;
        const covered = Math.max(0, Math.min(span, googleDay - bandStart));
        revealPct = span > 0 ? (covered / span) * 100 : 100;
    } else {
        attached = true;
        bandStart = googleDay;
        bandEnd = googleDay + remainingDays;
        revealPct = 0;
    }

    const startF = dayToFraction(bandStart);
    const endF = dayToFraction(bandEnd);
    return {
        visible: (endF - startF) > 0.001,
        attached,
        startF,
        endF,
        revealPct: Math.max(0, Math.min(100, revealPct))
    };
}

/** Paints the Safety Buffer band from current slider geometry. */
function _ppcUpdateBufferBand(slider, track, googleDay, platformDay, remainingBufferHours) {
    if (!slider || !track) return;
    const band = track.querySelector('.ppc-buffer-band');
    if (!band) return;

    const geo = _ppcBufferGeometry(
        googleDay,
        platformDay,
        remainingBufferHours,
        Number(slider.min),
        Number(slider.max)
    );

    band.style.setProperty('--ppc-buffer-start', geo.startF.toFixed(4));
    band.style.setProperty('--ppc-buffer-end', geo.endF.toFixed(4));
    track.style.setProperty('--ppc-buffer-reveal', geo.revealPct.toFixed(2) + '%');
    band.classList.toggle('is-visible', geo.visible);
    band.classList.toggle('is-attached', geo.visible && geo.attached);
    band.setAttribute('aria-hidden', geo.visible ? 'false' : 'true');
}

/**
 * Preview copy for the buffer legend — models the gap, does not spend buffer.
 * @returns {{ main: string, modeledHours: number, attached: boolean }}
 */
function _ppcBufferPreviewCopy(T, gapDays, remainingBufferHours) {
    const remainingDays = remainingBufferHours / 24;
    const usedHours = Math.min(gapDays * 24, remainingBufferHours);
    const modeledHours = Math.max(0, Math.round(remainingBufferHours - usedHours));
    const attached = gapDays > remainingDays + 1e-9;

    const tight = Number(gapDays) === 2 && modeledHours === 0;
    let main;
    if (tight) {
        main = T('ppcBufferPreviewTight', { hours: modeledHours, total: remainingBufferHours });
    } else if (gapDays <= 0) {
        main = T('ppcBufferPreviewFull', { hours: remainingBufferHours });
    } else if (!attached) {
        main = T('ppcBufferPreviewInside', { hours: modeledHours, total: remainingBufferHours });
    } else {
        main = T('ppcBufferPreviewAttached', { hours: remainingBufferHours });
    }
    return { main, modeledHours, attached, tight };
}

/** Updates all live-calculation UI elements in State #1 after slider/tip changes. */
function _ppcUpdateCalculations() {
    const slider = document.getElementById('ppc-slider');
    const tipEl = document.getElementById('ppc-tip-value');
    if (!slider) return;

    const googleDay = Number(slider.value);
    const platformDay = Number(slider.getAttribute('data-platform-day') || 0);
    const alreadyPaid = Number(slider.getAttribute('data-already-paid') || 0);
    const balance = Number(slider.getAttribute('data-balance') || 0);
    const consumedPendingHours = Number(slider.getAttribute('data-consumed-pending-hours') || 0);

    const gap = Math.max(0, platformDay - googleDay);
    const extraDays = Math.max(0, gap - 2);
    const protectionCost = _calcProtectionCost(gap, alreadyPaid);
    const tipAmount = tipEl ? Number(tipEl.textContent) || 0 : 0;
    const totalCost = protectionCost + tipAmount;
    const insufficient = totalCost > balance;

    // Update slider fill %
    const sliderMin = Number(slider.min);
    const sliderMax = Number(slider.max);
    const sliderRange = sliderMax - sliderMin;
    const sliderPct = sliderRange > 0 ? ((googleDay - sliderMin) / sliderRange) * 100 : 0;
    slider.style.setProperty('--ppc-slider-pct', sliderPct.toFixed(1) + '%');
    const sliderTrack = slider.closest('.ppc-slider-track');
    if (sliderTrack) {
        sliderTrack.style.setProperty('--ppc-slider-pct', sliderPct.toFixed(1) + '%');
        sliderTrack.style.setProperty('--ppc-slider-f', (sliderPct / 100).toFixed(4));
    }

    // Update big day display
    const dayDisplay = document.getElementById('ppc-slider-day-value');
    if (dayDisplay) dayDisplay.textContent = googleDay;

    // Math Logic for States
    const remainingBuffer = Math.max(0, 48 - consumedPendingHours);
    _ppcUpdateBufferBand(slider, sliderTrack, googleDay, platformDay, remainingBuffer);
    const T = (key, vars) => window.t(key, vars || {}, lang) || key;
    const preview = _ppcBufferPreviewCopy(T, gap, remainingBuffer);

    // Live buffer legend (preview — does not spend buffer)
    const legendMain = document.getElementById('ppc-buffer-legend-main');
    if (legendMain) legendMain.textContent = preview.main;

    let state = 'A';
    if (platformDay > 0 && googleDay > platformDay) {
        state = 'AHEAD';
    } else if (gap > 2) {
        state = 'C';
    } else if (gap === 2) {
        state = 'B';
    }

    const legendRow = legendMain && legendMain.closest('.ppc-slider-buffer-legend-row');
    if (legendRow) {
        legendRow.classList.toggle('is-tight', !!(preview.tight || state === 'B' || state === 'AHEAD'));
    }

    // Update Smart Status Block
    const statusBlock = document.getElementById('ppc-status-block');
    if (statusBlock) {
        let html = '';
        if (state === 'AHEAD') {
            statusBlock.className = 'ppc-status-block state-warning';
            html = `
                <div class="ppc-status-title">${window.escapeHTML(T('ppcAheadWarningTitle'))}</div>
                <div class="ppc-status-text">${window.escapeHTML(T('ppcAheadWarningText'))}</div>
            `;
        } else if (state === 'A') {
            statusBlock.className = 'ppc-status-block state-safe';
            const fillPct = Math.round((preview.modeledHours / 48) * 100);
            html = `
                <div class="ppc-status-title">${window.escapeHTML(T('ppcStateASafeTitle'))}</div>
                <div class="ppc-status-text">${window.escapeHTML(T('ppcStateASafeText'))}</div>
                <div class="ppc-status-buffer">
                    <div class="ppc-status-buffer-text">${window.escapeHTML(T('ppcStateASafeBuffer', { hours: preview.modeledHours }))}</div>
                    <div class="ppc-status-progress-bar">
                        <div class="ppc-status-progress-fill" style="width: ${fillPct}%;"></div>
                    </div>
                </div>
            `;
        } else if (state === 'B') {
            statusBlock.className = 'ppc-status-block state-warning';
            const fillPct = Math.round((preview.modeledHours / 48) * 100);
            const addDayCost = _calcProtectionCost(gap + 1, alreadyPaid);
            const canShiftSlider = googleDay > sliderMin;
            html = `
                <div class="ppc-status-title">${window.escapeHTML(T('ppcStateBWarningTitle'))}</div>
                <div class="ppc-status-text">${window.escapeHTML(T('ppcStateBWarningText'))}</div>
                <div class="ppc-status-buffer">
                    <div class="ppc-status-buffer-text">${window.escapeHTML(T('ppcStateBWarningBuffer', { hours: preview.modeledHours }))}</div>
                    <div class="ppc-status-progress-bar">
                        <div class="ppc-status-progress-fill" style="width: ${fillPct}%;"></div>
                    </div>
                </div>
                ${canShiftSlider ? `<button type="button" class="ppc-status-add-day-btn" onclick="_ppcRecommendExtraDay(); event.stopPropagation();">
                    ${window.escapeHTML(T('ppcStateBAddDayBtn', { amount: addDayCost }))}
                </button>` : ''}
            `;
        } else {
            statusBlock.className = 'ppc-status-block state-required';
            const bufferDays = remainingBuffer / 24;
            const totalLife = Math.round((14 + extraDays + bufferDays) * 10) / 10;
            const lifeDetailParts = [
                window.escapeHTML(T('ppcStateCLifeBase', { days: 14 }))
            ];
            if (extraDays > 0) {
                lifeDetailParts.push(`<span class="ppc-life-paid">${window.escapeHTML(T('ppcStateCLifePaid', { days: extraDays }))}</span>`);
            }
            lifeDetailParts.push(`<span class="ppc-life-buffer">${window.escapeHTML(T('ppcStateCLifeBuffer', { hours: remainingBuffer }))}</span>`);
            const lifeDetailHtml = lifeDetailParts.join(' + ');
            html = `
                <div class="ppc-status-title">${window.escapeHTML(T('ppcStateCRequiredTitle'))}</div>
                <div class="ppc-status-text">${window.escapeHTML(T('ppcStateCRequiredText'))}</div>
                <div class="ppc-status-cost-block">
                    <div class="ppc-status-cost-days">${window.escapeHTML(T('ppcGapCostLabel', { days: extraDays }))}</div>
                    <div class="ppc-status-cost-amount">${totalCost} $BUST</div>
                </div>
                <div class="ppc-status-life">
                    <div class="ppc-status-life-label">${window.escapeHTML(T('ppcStateCLifeLabel'))}</div>
                    <div class="ppc-status-life-total"><em>${window.escapeHTML(String(totalLife))}</em> <span class="ppc-status-life-unit">${window.escapeHTML(T('ppcStateCLifeTotalUnit'))}</span></div>
                    <div class="ppc-status-life-detail">${lifeDetailHtml}</div>
                </div>
            `;
        }
        statusBlock.innerHTML = html;
    }

    // Auto-expand/collapse $BUST purchase block
    const purchaseBlock = document.getElementById('ppc-purchase-block');
    if (purchaseBlock) {
        if (state === 'C') {
            purchaseBlock.style.display = 'block';
        } else {
            purchaseBlock.style.display = 'none';
        }
    }

    // Update totals
    const totalEl = document.getElementById('ppc-total-value');
    const insufficientNote = document.getElementById('ppc-insufficient-note');
    const submitBtn = document.getElementById('ppc-submit-btn');

    if (totalEl) {
        totalEl.textContent = totalCost + ' $BUST';
        if (insufficient) {
            totalEl.classList.add('insufficient');
        } else {
            totalEl.classList.remove('insufficient');
        }
    }
    if (insufficientNote) {
        if (insufficient) {
            insufficientNote.classList.add('visible');
        } else {
            insufficientNote.classList.remove('visible');
        }
    }
    if (submitBtn) {
        const busy = _pendingActions.has('project_sync_' + Number(_syncProjectId));
        submitBtn.disabled = insufficient || busy;
        let btnText = '';
        if (totalCost === 0) {
            btnText = window.t('ppcSyncFreeBtn', {}, lang) || '🛡 Synchronize';
        } else if (protectionCost === 0 && tipAmount > 0) {
            btnText = window.t('ppcAddPoolBtn', {}, lang) || '🛡 Add to Pool';
        } else {
            btnText = window.t('ppcSyncBtn', {}, lang) || '🛡 Synchronize & Pay';
        }
        paintProjectSyncButton(submitBtn, busy, btnText);
    }
}

function paintProjectSyncButton(button, busy, label) {
    button.classList.toggle('is-processing', busy);
    button.setAttribute('aria-busy', String(busy));
    button.textContent = busy ? window.t('ppcSyncProcessing', {}, lang) : label;
    if (busy) {
        button.disabled = true;
        button.insertAdjacentHTML('afterbegin', '<span class="btn-spinner" aria-hidden="true"></span>');
    }
}

function _ppcRecommendExtraDay() {
    const slider = document.getElementById('ppc-slider');
    if (!slider) return;
    const nextDay = Math.max(Number(slider.min), Number(slider.value) - 1);
    if (nextDay === Number(slider.value)) return;
    slider.value = String(nextDay);
    if (window.tg && window.tg.HapticFeedback) {
        window.tg.HapticFeedback.selectionChanged();
    }
    _ppcUpdateCalculations();
}
window._ppcRecommendExtraDay = _ppcRecommendExtraDay;

/** Changes the tip counter value by `delta` (step of 5). */
function _ppcChangeTip(delta) {
    const el = document.getElementById('ppc-tip-value');
    if (!el) return;
    const current = Number(el.textContent) || 0;
    const next = Math.max(0, current + delta);
    el.textContent = String(next);
    _ppcUpdateCalculations();
}

/** Adds `amount` to the tip counter. */
function _ppcAddTip(amount) {
    const el = document.getElementById('ppc-tip-value');
    if (!el) return;
    const current = Number(el.textContent) || 0;
    el.textContent = String(current + amount);
    _ppcUpdateCalculations();
}

/** Builds State #1 HTML — Not Synchronized. */
function _renderProtectionCenterState1(project, platformDay) {
    const t = window.App ? (typeof window.t === 'function' ? {} : {}) : {};
    const T = (key, vars) => window.t(key, vars || {}, lang) || key;
    const balance = (visibilityStats && typeof visibilityStats.balance_bust !== 'undefined')
        ? Number(visibilityStats.balance_bust || 0)
        : 0;
    const alreadyPaid = Number(project.paid_protection_days || project.purchased_protection_days || 0); // backend field, 0 by default

    // Slider bounds: min = max(1, platformDay-10) up to 14, max = 14
    const sliderMax = 14;
    const sliderMin = Math.min(14, Math.max(1, platformDay - 10));
    
    // Default to current synced Google Day or platformDay
    const hasExistingSync = _isProjectSyncedSafe(project);
    const currentGoogleDay = hasExistingSync ? getProjectCurrentGoogleDay(project, platformDay) : Math.min(14, platformDay);
    const sliderDefault = Math.max(sliderMin, Math.min(sliderMax, currentGoogleDay));

    // Tick labels for the slider
    const tickLabels = [];
    for (let d = sliderMin; d <= sliderMax; d++) {
        if (d === sliderMin || d === sliderMax || d === platformDay) {
            tickLabels.push(`<span>${d}</span>`);
        } else if ((sliderMax - sliderMin) <= 10) {
            tickLabels.push(`<span>${d}</span>`);
        } else {
            tickLabels.push(`<span></span>`);
        }
    }
    // Compute pct for initial render
    const sliderRange = sliderMax - sliderMin;
    const initPct = sliderRange > 0 ? ((sliderDefault - sliderMin) / sliderRange) * 100 : 100;
    const initFraction = sliderRange > 0 ? (sliderDefault - sliderMin) / sliderRange : 1;

    // Initial Safety Buffer band (home slot under green, revealed as thumb moves left)
    const consumedBufferHours = Math.max(0, Number(project.consumed_pending_hours || 0));
    const remainingBufferHours = Math.max(0, Math.min(48, 48 - consumedBufferHours));
    const initGap = Math.max(0, platformDay - sliderDefault);
    const initBufferGeo = _ppcBufferGeometry(
        sliderDefault,
        platformDay,
        remainingBufferHours,
        sliderMin,
        sliderMax
    );
    const initPreview = _ppcBufferPreviewCopy(T, initGap, remainingBufferHours);

    const initCost = _calcProtectionCost(initGap, alreadyPaid);
    const initIsFree = initCost === 0;

    return `
        <p class="ppc-subtitle">${window.escapeHTML(T('ppcSubtitleNotSynced'))}</p>

        <div class="ppc-actions-row">
            <a href="https://play.google.com/console/" target="_blank" class="ppc-btn-console" onclick="if(window.tg&&window.tg.openLink)window.tg.openLink('https://play.google.com/console/'); return false;">
                ▶ ${window.escapeHTML(T('ppcOpenConsoleBtn'))}
            </a>
            <button type="button" class="ppc-btn-howworks" onclick="toggleTestingDayInstructions()">
                ${window.escapeHTML(T('ppcHowWorksBtn'))}
            </button>
        </div>

        <div id="testing-day-instructions" class="ppc-instructions-accordion">
            <p>${window.escapeHTML(T('ppcTestingDayInstructionsText'))}</p>
            <img src="images/Testing_day.png" alt="Testing Day Screenshot">
        </div>

        <!-- Slider Card -->
        <div class="ppc-card">
            <div class="ppc-card-title">${window.escapeHTML(T('ppcSliderLabel'))}</div>
            <div class="ppc-slider-wrapper">
                <div class="ppc-slider-day-display">
                    <div style="display:flex;align-items:flex-end;gap:6px;">
                        <span class="ppc-slider-day-value" id="ppc-slider-day-value">${sliderDefault}</span>
                        <span class="ppc-slider-day-unit">/ 14</span>
                    </div>
                    <div class="ppc-platform-badge">${window.escapeHTML(T('ppcPlatformDayLabel', { day: platformDay }))}</div>
                </div>
                <div
                    class="ppc-slider-track"
                    id="ppc-slider-track"
                    style="--ppc-slider-pct: ${initPct.toFixed(1)}%; --ppc-slider-f: ${initFraction.toFixed(4)}; --ppc-buffer-reveal: ${initBufferGeo.revealPct.toFixed(2)}%;"
                >
                    <div class="ppc-slider-track-base"></div>
                    <div class="ppc-slider-track-fill"></div>
                    <div
                        class="ppc-buffer-band${initBufferGeo.visible ? ' is-visible' : ''}${initBufferGeo.attached ? ' is-attached' : ''}"
                        style="--ppc-buffer-start: ${initBufferGeo.startF.toFixed(4)}; --ppc-buffer-end: ${initBufferGeo.endF.toFixed(4)};"
                        aria-hidden="${initBufferGeo.visible ? 'false' : 'true'}"
                    ></div>
                    <input
                        type="range"
                        id="ppc-slider"
                        class="ppc-slider"
                        min="${sliderMin}"
                        max="${sliderMax}"
                        step="1"
                        value="${sliderDefault}"
                        data-platform-day="${platformDay}"
                        data-already-paid="${alreadyPaid}"
                        data-balance="${balance}"
                        data-consumed-pending-hours="${project.consumed_pending_hours || 0}"
                        oninput="_ppcUpdateCalculations()"
                    />
                </div>
                <div class="ppc-slider-tick-row">
                    ${tickLabels.join('')}
                </div>
                <div class="ppc-slider-buffer-legend">
                    <div class="ppc-slider-buffer-legend-row${initPreview.tight ? ' is-tight' : ''}">
                        <span class="ppc-slider-buffer-swatch"></span>
                        <span id="ppc-buffer-legend-main">${window.escapeHTML(initPreview.main)}</span>
                    </div>
                </div>
            </div>

            <!-- Smart Status Block -->
            <div id="ppc-status-block"></div>

            <!-- purchase block containing Tip Counter + Finance Summary -->
            <div id="ppc-purchase-block" style="display: none; margin-top: 14px;">
                <!-- Tip Counter -->
                <div class="ppc-tip-section" id="ppc-tip-section" style="display:block;">
                    <div class="ppc-tip-label">${window.escapeHTML(T('ppcTipLabel'))}</div>
                    <div class="ppc-tip-hint">${window.escapeHTML(T('ppcTipHint'))}</div>
                    <div class="ppc-tip-row">
                        <div class="ppc-tip-counter">
                            <button class="ppc-tip-btn" type="button" onclick="_ppcChangeTip(-5)">−</button>
                            <span class="ppc-tip-value" id="ppc-tip-value">0</span>
                            <button class="ppc-tip-btn" type="button" onclick="_ppcChangeTip(5)">+</button>
                        </div>
                        <div class="ppc-tip-chips">
                            <button class="ppc-tip-chip" type="button" onclick="_ppcAddTip(10)">+10</button>
                            <button class="ppc-tip-chip" type="button" onclick="_ppcAddTip(50)">+50</button>
                            <button class="ppc-tip-chip" type="button" onclick="_ppcAddTip(100)">+100</button>
                        </div>
                    </div>
                </div>

                <!-- Finance Summary -->
                <div class="ppc-finance-block">
                    <div class="ppc-balance-row">
                        <span>${window.escapeHTML(T('ppcBalanceCaption'))}</span>
                        <span class="ppc-balance-value">${window.escapeHTML(formatBustAmount ? formatBustAmount(balance) : (String(balance) + ' $BUST'))}</span>
                    </div>
                    <div class="ppc-total-row">
                        <span>${window.escapeHTML(T('ppcTotalCostLabel'))}</span>
                        <span class="ppc-total-value${initCost > balance ? ' insufficient' : ''}" id="ppc-total-value">${initCost} $BUST</span>
                    </div>
                    <div class="ppc-insufficient-note${initCost > balance ? ' visible' : ''}" id="ppc-insufficient-note">
                        ${window.escapeHTML(T('ppcInsufficientFunds'))}
                    </div>
                </div>
            </div>

            <!-- Message -->
            <textarea
                id="ppc-message-input"
                class="ppc-message-input"
                rows="3"
                placeholder="${window.escapeHTML(T('ppcMessagePlaceholder'))}"
            >${window.escapeHTML(hasExistingSync ? (project.sync_message || '') : '')}</textarea>

            <!-- Submit -->
            <button
                id="ppc-submit-btn"
                class="ppc-submit-btn"
                type="button"
                ${initCost > balance ? 'disabled' : ''}
                onclick="saveProjectSync()"
            >${initCost === 0 ? window.escapeHTML(T('ppcSyncFreeBtn')) : window.escapeHTML(T('ppcSyncBtn'))}</button>
        </div>
    `;
}

/** Builds State #2 HTML — Project Protected. */
function _renderProtectionCenterState2(project, platformDay, googleDay) {
    const T = (key, vars) => window.t(key, vars || {}, lang) || key;
    const locale = lang === 'ru' ? 'ru-RU' : 'en-US';
    const leftDays = Math.max(0, 14 - googleDay);

    const extraPaid = Number(project.paid_protection_days || project.purchased_protection_days || 0);
    const protectionTotal = Math.max(0, leftDays + extraPaid);

    // Exact completion timestamp — FIXED (does not drift on page refresh)
    const isPendingCompletion = String(project.app_status || project.status || '').toLowerCase() === 'pending_completion';
    const createdTime = project.created_at ? new Date(project.created_at).getTime() : Date.now();
    const consumedPendingHours = Number(project.consumed_pending_hours || 0);
    const pendingStartedAt = project.pending_completion_started_at ? new Date(project.pending_completion_started_at).getTime() : null;

    let archiveDate;
    let remainingBufferHours;
    if (isPendingCompletion && pendingStartedAt) {
        // IN buffer: deadline is FIXED — pending_completion_started_at + 48h
        const remainingMs = Math.max(0, (pendingStartedAt + 48 * 60 * 60 * 1000) - Date.now());
        remainingBufferHours = Math.min(48, Math.max(0, Math.ceil(remainingMs / (60 * 60 * 1000))));
        archiveDate = new Date(pendingStartedAt + 48 * 60 * 60 * 1000);
    } else {
        // NOT in buffer yet: deadline is in the future — created_at + 14d + extraPaid + 48h
        remainingBufferHours = 48;
        const bufferStartTime = createdTime + (14 * 24 * 60 * 60 * 1000) + (extraPaid * 24 * 60 * 60 * 1000);
        archiveDate = new Date(bufferStartTime + (48 * 60 * 60 * 1000));
    }

    const activeProtectionText = lang === 'ru'
        ? `${extraPaid} дн. + ${remainingBufferHours}ч`
        : `${extraPaid}d + ${remainingBufferHours}h`;
    const archiveDateStr = formatArchiveDate(archiveDate, lang);

    // Last sync note
    const lastSyncDate = parseLocalDateOnly(project.last_sync_date);
    const updatedDaysAgo = lastSyncDate ? getDayDiffFromToday(lastSyncDate) : 0;
    const syncNoteStale = updatedDaysAgo >= 7;

    // Lifecycle timeline phases
    const phases = [];
    
    if (extraPaid > 0) {
        // Phase 1: Active Testing (Days 1-14)
        phases.push({
            emoji: '🟢',
            name: T('ppcTimelineActive'),
            days: lang === 'ru' ? 'Дни 1–14' : 'Days 1–14',
            dotColor: 'green',
            isCurrent: platformDay <= 14,
            isPast: platformDay > 14
        });

        // Phase 2: Extended Protection (Days 15 to 14 + extraPaid)
        phases.push({
            emoji: '🛡',
            name: T('ppcTimelineExtra'),
            days: lang === 'ru' ? `Дни 15–${14 + extraPaid}` : `Days 15–${14 + extraPaid}`,
            dotColor: 'blue',
            isCurrent: platformDay > 14 && platformDay <= (14 + extraPaid),
            isPast: platformDay > (14 + extraPaid)
        });

        // Phase 3: Safety Buffer (occupies exactly 48h AFTER extended protection ends)
        phases.push({
            emoji: '⏳',
            name: T('ppcTimelinePending'),
            days: lang === 'ru' ? `Дни ${15 + extraPaid}–${16 + extraPaid}` : `Days ${15 + extraPaid}–${16 + extraPaid}`,
            dotColor: 'yellow',
            isCurrent: isPendingCompletion || (platformDay > (14 + extraPaid) && platformDay <= (16 + extraPaid)),
            isPast: platformDay > (16 + extraPaid) && !isPendingCompletion
        });

        // Phase 4: Archive
        phases.push({
            emoji: '🏁',
            name: T('ppcTimelineArchive'),
            days: archiveDateStr,
            dotColor: 'archive',
            isCurrent: platformDay > (16 + extraPaid) && !isPendingCompletion,
            isPast: false
        });
    } else {
        // Phase 1: Active Testing (Days 1-14)
        phases.push({
            emoji: '🟢',
            name: T('ppcTimelineActive'),
            days: lang === 'ru' ? 'Дни 1–14' : 'Days 1–14',
            dotColor: 'green',
            isCurrent: platformDay <= 14,
            isPast: platformDay > 14
        });

        // Phase 2: Safety Buffer (Days 15-16, 48h)
        phases.push({
            emoji: '⏳',
            name: T('ppcTimelinePending'),
            days: lang === 'ru' ? 'Дни 15–16' : 'Days 15–16',
            dotColor: 'yellow',
            isCurrent: isPendingCompletion || (platformDay > 14 && platformDay <= 16),
            isPast: platformDay > 16 && !isPendingCompletion
        });

        // Phase 3: Archive
        phases.push({
            emoji: '🏁',
            name: T('ppcTimelineArchive'),
            days: archiveDateStr,
            dotColor: 'archive',
            isCurrent: platformDay > 16 && !isPendingCompletion,
            isPast: false
        });
    }

    let timelineHtml = '';
    phases.forEach((phase, i) => {
        const isCurrentClass = phase.isCurrent ? ' current' : '';
        const connectorFilled = phase.isPast ? ' filled' : '';
        if (i > 0) {
            timelineHtml += `<div class="ppc-timeline-connector${connectorFilled}"></div>`;
        }
        timelineHtml += `
            <div class="ppc-timeline-phase${isCurrentClass}" style="width:115px;">
                <div class="ppc-phase-dot ${phase.isCurrent ? phase.dotColor : ''}${phase.isCurrent ? ' current' : ''}"></div>
                <div class="ppc-phase-label-wrap">
                    <span class="ppc-phase-emoji">${phase.emoji}</span>
                    <span class="ppc-phase-name">${window.escapeHTML(phase.name)}</span>
                    <span class="ppc-phase-days">${window.escapeHTML(phase.days)}</span>
                </div>
            </div>
        `;
    });

    // Reward pool
    const poolAmount = Number(project.protection_bust_pool || 0);
    // Remaining days of protection
    const remainingDays = platformDay < 15
        ? extraPaid
        : Math.max(0, (14 + extraPaid) - platformDay + 1);

    // Daily pool: poolAmount / remainingDays (if remainingDays > 0)
    const dailyPoolAmount = remainingDays > 0 ? (poolAmount / remainingDays) : 0;
    const dailyPoolAmountFormatted = typeof formatUiAmount === 'function' ? formatUiAmount(dailyPoolAmount, 1) : dailyPoolAmount.toFixed(1);

    const rewardText = (poolAmount > 0 && dailyPoolAmount > 0)
        ? T('ppcRewardPerTesterDay', { amount: dailyPoolAmountFormatted })
        : T('ppcRewardPerTesterDayZero');
    const subtitleText = T('ppcRewardPoolSubtitle', { days: extraPaid, remaining: remainingDays });

    // Pending release attention
    const pendingHtml = isPendingCompletion
        ? `<div style="background:rgba(255,149,0,0.1);border:1px solid rgba(255,149,0,0.3);border-radius:12px;padding:12px;margin-bottom:14px;font-size:12px;line-height:1.5;color:#ffb84d;font-weight:600;">${window.escapeHTML(window.t('pendingReleaseOwnerSyncHint', {}, lang))}</div>`
        : '';

    // Safety Buffer Calculations
    const bufferStart = (isPendingCompletion && pendingStartedAt)
        ? new Date(pendingStartedAt)
        : new Date(createdTime + (14 * 24 * 60 * 60 * 1000) + (extraPaid * 24 * 60 * 60 * 1000));
    const equatorDate = new Date(bufferStart.getTime() + (24 * 60 * 60 * 1000));
    const bufferStartStr = formatArchiveDate(bufferStart, lang);
    const equatorStr = formatArchiveDate(equatorDate, lang, true);
    const dynamicConsumedHours = 48 - remainingBufferHours;
    const bufferFillPercent = Math.min(100, Math.max(0, (dynamicConsumedHours / 48) * 100));

    let cardHtml = '';
    if (extraPaid === 0) {
        // Scenario A: No protection days purchased. Show Safety Buffer timeline card only.
        cardHtml = `
            <div class="ppc-buffer-card">
                <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 16px;">
                    <div class="ppc-buffer-card-title" style="margin-bottom: 0;">
                        ⏳ <span>${window.escapeHTML(lang === 'ru' ? 'Буфер безопасности' : 'Safety Buffer')}</span>
                    </div>
                    <div class="ppc-reward-pool-amount-wrap">
                        <div class="ppc-reward-pool-amount" style="color: var(--stage-buffer); font-size: 18px; font-weight: 800;">
                            ${remainingBufferHours <= 0 
                                ? window.escapeHTML(T('ppcBufferAwaitingArchiving'))
                                : window.escapeHTML(T('ppcBufferRemainingHours', { hours: remainingBufferHours }))}
                        </div>
                        ${remainingBufferHours > 0 ? `
                        <div class="ppc-reward-pool-status" style="background: var(--stage-buffer-surface); color: var(--stage-buffer); border-color: var(--stage-buffer-border); font-size: 11px;">
                            ${window.escapeHTML(T('ppcBufferRemainingLabel'))}
                        </div>
                        ` : ''}
                    </div>
                </div>
                <div class="ppc-buffer-desc" style="font-size: 12px; line-height: 1.5; color: var(--hint-color); margin-bottom: 12px;">
                    ${window.escapeHTML(T('ppcBufferTabDesc'))}
                </div>
                <div class="ppc-buffer-timeline-wrapper">
                    <div class="ppc-buffer-bar-container">
                        <div class="ppc-buffer-bar-fill" style="width: ${bufferFillPercent}%;"></div>
                    </div>
                    <div class="ppc-buffer-ticks">
                        <div class="ppc-buffer-tick-item start">
                            <div class="ppc-buffer-tick-label">${window.escapeHTML(lang === 'ru' ? 'Старт' : 'Start')}</div>
                            <div class="ppc-buffer-tick-time">${window.escapeHTML(bufferStartStr)}</div>
                        </div>
                        <div class="ppc-buffer-tick-item equator">
                            <div class="ppc-buffer-tick-label">${window.escapeHTML(lang === 'ru' ? 'Экватор (24ч)' : 'Equator (24h)')}</div>
                            <div class="ppc-buffer-tick-time">${window.escapeHTML(equatorStr)}</div>
                        </div>
                        <div class="ppc-buffer-tick-item end">
                            <div class="ppc-buffer-tick-label">${window.escapeHTML(lang === 'ru' ? 'Архив (48ч)' : 'Archive (48h)')}</div>
                            <div class="ppc-buffer-tick-time">${window.escapeHTML(archiveDateStr)}</div>
                        </div>
                    </div>
                </div>
            </div>
        `;
    } else {
        // Scenario B: Protection days purchased. Show Segmented Tabs Card.
        cardHtml = `
            <div class="ppc-center-section tab-reward">
                <div class="ppc-segmented-tabs">
                    <button type="button" class="ppc-tab-btn active" data-tab="reward" onclick="window._ppcSwitchTab(this, 'reward')">
                        🛡 ${window.escapeHTML(lang === 'ru' ? 'Пул наград' : 'Reward Pool')}
                    </button>
                    <button type="button" class="ppc-tab-btn" data-tab="buffer" onclick="window._ppcSwitchTab(this, 'buffer')">
                        ⏳ ${window.escapeHTML(lang === 'ru' ? 'Буфер безопасности' : 'Safety Buffer')}
                    </button>
                </div>

                <div class="ppc-tabbed-card">
                    <!-- Tab 1: Reward Pool Content -->
                    <div class="ppc-tab-content reward-content">
                        <div class="ppc-reward-pool-header" style="margin-bottom: 12px;">
                            <div class="ppc-reward-pool-label-left" style="color: var(--reward);">${window.escapeHTML(T('ppcRewardPoolLeftLabel'))}</div>
                            <div class="ppc-reward-pool-amount-wrap">
                                <div class="ppc-reward-pool-amount" style="color: var(--reward); font-size: 18px; font-weight: 800;">${window.escapeHTML(T('ppcRewardPoolAmount', { amount: poolAmount }))}</div>
                                <div class="ppc-reward-pool-status" style="background: var(--reward-surface); color: var(--reward); border-color: var(--reward-border); font-size: 11px;">${window.escapeHTML(T('ppcRewardPoolLocked'))}</div>
                            </div>
                        </div>
                        <div class="ppc-reward-pool-desc" style="font-size: 12px; line-height: 1.5; color: var(--hint-color);">${window.escapeHTML(T('ppcRewardPoolDesc'))}</div>

                        <div style="margin-top: 16px; display: flex; align-items: flex-end; justify-content: space-between; gap: 8px;">
                            <div style="display: flex; flex-direction: column; gap: 4px;">
                                <div class="ppc-reward-per-tester-day" style="font-size: 13px; color: var(--hint-color); font-weight: 600;">
                                    ${window.escapeHTML(rewardText)}
                                </div>
                                <div class="ppc-reward-pool-details-subtitle" style="font-size: 11px; color: var(--hint-color); font-weight: 400; opacity: 0.8;">
                                    ${window.escapeHTML(subtitleText)}
                                </div>
                            </div>
                            <button type="button" class="ppc-add-pool-btn" style="margin-top: 0; flex-shrink: 0;" onclick="openPpcTopUpModal()">
                                ${lang === 'ru' ? '+ Пополнить пул' : '+ Add to Pool'}
                            </button>
                        </div>
                    </div>

                    <!-- Tab 2: Safety Buffer Content -->
                    <div class="ppc-tab-content buffer-content" style="display: none;">
                        <div class="ppc-reward-pool-header" style="margin-bottom: 12px;">
                            <div class="ppc-reward-pool-label-left" style="color: var(--stage-buffer);">${window.escapeHTML(T('ppcBufferRemainingLeftLabel'))}</div>
                            <div class="ppc-reward-pool-amount-wrap">
                                <div class="ppc-reward-pool-amount" style="color: var(--stage-buffer); font-size: 18px; font-weight: 800;">
                                    ${remainingBufferHours <= 0 
                                        ? window.escapeHTML(T('ppcBufferAwaitingArchiving'))
                                        : window.escapeHTML(T('ppcBufferRemainingHours', { hours: remainingBufferHours }))}
                                </div>
                                ${remainingBufferHours > 0 ? `
                                <div class="ppc-reward-pool-status" style="background: var(--stage-buffer-surface); color: var(--stage-buffer); border-color: var(--stage-buffer-border); font-size: 11px;">
                                    ${window.escapeHTML(T('ppcBufferRemainingLabel'))}
                                </div>
                                ` : ''}
                            </div>
                        </div>
                        <div class="ppc-buffer-desc" style="font-size: 12px; line-height: 1.5; color: var(--hint-color); margin-bottom: 12px;">
                            ${window.escapeHTML(T('ppcBufferTabDesc'))}
                        </div>
                        <div class="ppc-buffer-timeline-wrapper">
                            <div class="ppc-buffer-bar-container">
                                <div class="ppc-buffer-bar-fill" style="width: ${bufferFillPercent}%;"></div>
                            </div>
                            <div class="ppc-buffer-ticks">
                                <div class="ppc-buffer-tick-item start">
                                    <div class="ppc-buffer-tick-label">${window.escapeHTML(lang === 'ru' ? 'Старт' : 'Start')}</div>
                                    <div class="ppc-buffer-tick-time">${window.escapeHTML(bufferStartStr)}</div>
                                </div>
                                <div class="ppc-buffer-tick-item equator">
                                    <div class="ppc-buffer-tick-label">${window.escapeHTML(lang === 'ru' ? 'Экватор (24ч)' : 'Equator (24h)')}</div>
                                    <div class="ppc-buffer-tick-time">${window.escapeHTML(equatorStr)}</div>
                                </div>
                                <div class="ppc-buffer-tick-item end">
                                    <div class="ppc-buffer-tick-label">${window.escapeHTML(lang === 'ru' ? 'Архив (48ч)' : 'Archive (48h)')}</div>
                                    <div class="ppc-buffer-tick-time">${window.escapeHTML(archiveDateStr)}</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    return `
        <!-- Protected Hero -->
        <div class="ppc-protected-hero">
            <div class="ppc-shield-icon">🛡</div>
            <div class="ppc-protected-title">${window.escapeHTML(project.name || project.package_name || project.package || ('App ' + project.id))}</div>
            <div class="ppc-protected-subtitle">${window.escapeHTML(T('ppcSubtitleProtected'))}</div>
        </div>

        ${pendingHtml}

        <div class="ppc-sync-note${syncNoteStale ? ' stale' : ''}">
            ${lastSyncDate ? window.escapeHTML(T('ppcLastSyncedAt', { date: lastSyncDate.toLocaleDateString(locale), days: updatedDaysAgo })) : ''}
        </div>

        <!-- Status Metrics Card -->
        <div class="ppc-card">
            <div class="ppc-metrics-grid">
                <div class="ppc-metric-item">
                    <div class="ppc-metric-label">${window.escapeHTML(T('ppcPlatformDayCardLabel'))}</div>
                    <div class="ppc-metric-value blue">${platformDay}<span style="font-size:13px;font-weight:500;color:var(--hint-color);">/24</span></div>
                </div>
                <div class="ppc-metric-item">
                    <div class="ppc-metric-label">${window.escapeHTML(T('ppcGoogleDayCardLabel'))}</div>
                    <div class="ppc-metric-value green">${googleDay}<span style="font-size:13px;font-weight:500;color:var(--hint-color);">/14</span></div>
                </div>
                <div class="ppc-metric-item">
                    <div class="ppc-metric-label">${window.escapeHTML(T('ppcActiveProtectionLabel'))}</div>
                    <div class="ppc-metric-value green" style="font-size:15px;">${activeProtectionText}</div>
                </div>
                <div class="ppc-metric-item">
                    <div class="ppc-metric-label">${window.escapeHTML(T('ppcArchiveDateLabel'))}</div>
                    <div class="ppc-metric-value hint" style="font-size:15px;">${archiveDateStr}</div>
                </div>
            </div>
        </div>

        <!-- Lifecycle Timeline Card -->
        <div class="ppc-card">
            <div class="ppc-card-title" style="display:flex; justify-content:space-between; align-items:center;">
                <span>${lang === 'ru' ? 'Жизненный цикл проекта' : 'Project Lifecycle'}</span>
                <span style="font-size:10px; font-weight:500; color:var(--hint-color); text-transform:none; letter-spacing:0; opacity:0.8; display:flex; align-items:center; gap:3px;">
                    ${lang === 'ru' ? 'листайте' : 'swipe'} ↔
                </span>
            </div>
            <div class="ppc-timeline-wrap">
                <div class="ppc-timeline">
                    ${timelineHtml}
                </div>
            </div>
        </div>

        ${cardHtml}

        <!-- Sync message (if any) -->
        ${project.sync_message ? `
            <div class="ppc-card" style="margin-bottom:14px;">
                <div class="ppc-card-title">${window.escapeHTML(window.t('syncMessageLabel', {}, lang))}</div>
                <div style="font-size:13px;line-height:1.55;color:var(--text-color);">${escapeHtmlWithBreaks(project.sync_message)}</div>
            </div>
        ` : ''}

        <!-- Update sync button -->
        <button type="button" class="ppc-submit-btn" style="background:rgba(255,255,255,0.07);color:var(--text-color);box-shadow:none;border:1px solid rgba(255,255,255,0.12);" onclick="_ppcSwitchToEditMode()">
            ${window.escapeHTML(T('ppcUpdateSyncBtn'))}
        </button>
    `;
}

/** Switches from State #2 view to State #1 edit mode. */
function _ppcSwitchToEditMode() {
    if (!_syncProjectId) return;
    const project = myProjects.find(item => Number(item.id) === Number(_syncProjectId));
    if (!project) return;
    const platformDay = getProjectPlatformDay(project.created_at);
    const body = document.getElementById('protection-center-body');
    if (body) body.innerHTML = _renderProtectionCenterState1(project, platformDay);
    _ppcUpdateCalculations();
}

/** Opens the dedicated Top-Up Pool bottom-sheet modal. */
function openPpcTopUpModal() {
    if (!_syncProjectId) return;
    const project = myProjects.find(item => Number(item.id) === Number(_syncProjectId));
    if (!project) return;
    const T = (key, vars) => window.t(key, vars || {}, lang) || key;
    const balance = (visibilityStats && typeof visibilityStats.balance_bust !== 'undefined')
        ? Number(visibilityStats.balance_bust || 0)
        : 0;
    const poolAmount = Number(project.protection_bust_pool || 0);

    // Remove existing topup modal if any
    const existing = document.getElementById('ppc-topup-modal');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = 'ppc-topup-modal';
    overlay.className = 'ppc-topup-overlay';
    overlay.setAttribute('onclick', 'closePpcTopUpModal()');

    overlay.innerHTML = `
        <div class="ppc-topup-sheet" onclick="event.stopPropagation()">
            <div class="ppc-topup-handle"></div>
            <div class="ppc-topup-title">🛡 ${window.escapeHTML(T('ppcTopupModalTitle'))}</div>
            <div class="ppc-topup-desc">${window.escapeHTML(T('ppcTopupModalDesc'))}</div>

            <div class="ppc-topup-pool-row">
                <span class="ppc-topup-pool-label">${window.escapeHTML(T('ppcTopupCurrentPool'))}</span>
                <span class="ppc-topup-pool-value notranslate">${poolAmount} $BUST</span>
            </div>

            <div class="ppc-topup-counter-row">
                <button type="button" class="ppc-topup-step-btn" onclick="_ppcTopupChangeTip(-5)">−</button>
                <div class="ppc-topup-counter-wrap">
                    <span class="ppc-topup-value notranslate" id="ppc-topup-amount">0</span>
                    <span class="ppc-topup-unit">$BUST</span>
                </div>
                <button type="button" class="ppc-topup-step-btn" onclick="_ppcTopupChangeTip(5)">+</button>
            </div>

            <div class="ppc-topup-chips">
                <button type="button" class="ppc-topup-chip" onclick="_ppcTopupAddTip(10)">+10</button>
                <button type="button" class="ppc-topup-chip" onclick="_ppcTopupAddTip(50)">+50</button>
                <button type="button" class="ppc-topup-chip" onclick="_ppcTopupAddTip(100)">+100</button>
            </div>

            <div class="ppc-topup-balance-row" id="ppc-topup-balance-row">
                <span>${window.escapeHTML(T('ppcTopupBalance'))}</span>
                <span class="notranslate" id="ppc-topup-balance-val">${balance.toFixed(1)} $BUST</span>
            </div>

            <button type="button" class="ppc-topup-submit" id="ppc-topup-submit-btn" onclick="savePpcTopUp()" disabled>
                ${window.escapeHTML(T('ppcTopupConfirmBtn'))}
            </button>
            <button type="button" class="ppc-topup-cancel" onclick="closePpcTopUpModal()">
                ${window.escapeHTML(T('btnCancel'))}
            </button>
        </div>
    `;
    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add('active'));
}

/** Closes the Top-Up Pool modal. */
function closePpcTopUpModal() {
    const overlay = document.getElementById('ppc-topup-modal');
    if (!overlay) return;
    overlay.classList.remove('active');
    setTimeout(() => overlay.remove(), 280);
}

/** Steps the top-up amount by delta (multiples of 5, min 0). */
function _ppcTopupChangeTip(delta) {
    const el = document.getElementById('ppc-topup-amount');
    if (!el) return;
    const current = Number(el.textContent) || 0;
    const next = Math.max(0, current + delta);
    el.textContent = String(next);
    _ppcTopupUpdateState();
}

/** Adds a fixed amount to the top-up counter. */
function _ppcTopupAddTip(amount) {
    const el = document.getElementById('ppc-topup-amount');
    if (!el) return;
    const current = Number(el.textContent) || 0;
    el.textContent = String(current + amount);
    _ppcTopupUpdateState();
}

/** Updates balance display and submit button state for the top-up modal. */
function _ppcTopupUpdateState() {
    const amountEl = document.getElementById('ppc-topup-amount');
    const balanceEl = document.getElementById('ppc-topup-balance-val');
    const submitBtn = document.getElementById('ppc-topup-submit-btn');
    if (!amountEl) return;
    const tipAmount = Number(amountEl.textContent) || 0;
    const balance = (visibilityStats && typeof visibilityStats.balance_bust !== 'undefined')
        ? Number(visibilityStats.balance_bust || 0)
        : 0;
    const remaining = balance - tipAmount;
    if (balanceEl) {
        balanceEl.textContent = remaining.toFixed(1) + ' $BUST';
        balanceEl.style.color = remaining < 0 ? '#ff3b30' : '';
    }
    if (submitBtn) {
        submitBtn.disabled = tipAmount <= 0 || remaining < 0;
    }
}

/**
 * Opens the Project Protection Center full-screen view for the given project.
 * Replaces the old openSyncModal().
 */
function openProtectionCenter(projectId) {
    const project = myProjects.find(item => Number(item.id) === Number(projectId));
    const view = document.getElementById('protection-center');
    const body = document.getElementById('protection-center-body');
    const headerTitle = document.getElementById('ppc-header-title');

    if (!project || !view || !body) return;

    _syncProjectId = Number(projectId);

    if (headerTitle) headerTitle.textContent = window.t('ppcTitle', {}, lang) || 'Project Protection Center';

    // Compute platform day
    const platformDay = getProjectPlatformDay(project.created_at);

    const isSynced = _isProjectSyncedSafe(project);
    const googleDay = isSynced ? getProjectCurrentGoogleDay(project, platformDay) : 0;

    // Show loading spinner briefly then render
    body.innerHTML = `<div class="ppc-spinner"><div class="ppc-spinner-ring"></div></div>`;

    // Slide in
    view.classList.add('active');
    if (typeof syncTelegramBackButton === 'function') syncTelegramBackButton();
    if (typeof syncPipelineHeaderVisibility === 'function') syncPipelineHeaderVisibility();

    // Hide bottom nav while open
    const bottomNav = document.querySelector('.bottom-nav');
    if (bottomNav) bottomNav.style.display = 'none';

    // Render content after a microtask (let slide animation start first)
    setTimeout(() => {
        if (isSynced) {
            body.innerHTML = _renderProtectionCenterState2(project, platformDay, googleDay);
        } else {
            body.innerHTML = _renderProtectionCenterState1(project, platformDay);
            _ppcUpdateCalculations();
        }
    }, 60);
}

/**
 * Closes the Project Protection Center.
 * Replaces the old closeSyncModal().
 */
function closeProtectionCenter() {
    const view = document.getElementById('protection-center');
    const body = document.getElementById('protection-center-body');
    if (view) view.classList.remove('active');
    if (typeof syncTelegramBackButton === 'function') syncTelegramBackButton();
    if (typeof syncPipelineHeaderVisibility === 'function') syncPipelineHeaderVisibility();

    // Restore bottom nav
    const bottomNav = document.querySelector('.bottom-nav');
    if (bottomNav) bottomNav.style.display = '';

    _syncProjectId = null;

    // Clear body after animation completes
    setTimeout(() => {
        if (body && view && !view.classList.contains('active')) {
            body.innerHTML = '';
        }
    }, 380);
}

// Legacy aliases for any remaining callers
function openSyncModal(projectId) { openProtectionCenter(projectId); }
function closeSyncModal(event) {
    // Only close if called without event (direct call) or backdrop click pattern
    if (!event || event.target === document.getElementById('sync-modal')) {
        closeProtectionCenter();
    }
}



function renderArchivedProjects(force) {
    if (!force && !isTabVisible('projects')) return;
    const section = document.getElementById('archive-section');
    if (!section) return;
    const archiveWasOpen = !!section.querySelector('.archive-list:not(.is-collapsed)');
    const activePackages = new Set((myProjects || []).map(function(project) {
        return String(project.package || '').trim().toLowerCase();
    }).filter(Boolean));
    const visibleArchivedProjects = (archivedProjects || []).filter(function(project) {
        if (project.phase === 'moderation' || project.phase === 'live') return false;
        const packageName = String(project.package_name || '').trim().toLowerCase();
        return !packageName || !activePackages.has(packageName);
    });

    function paintArchive(gtArchivedOrders) {
        const keepArchiveOpen = archiveWasOpen || !!section.querySelector('.archive-list:not(.is-collapsed)');
        const gtOrders = (gtArchivedOrders || []).filter(function (order) {
            const key = cancelledOrderStorageKey(order);
            try { return !key || localStorage.getItem(key) !== '1'; }
            catch (_) { return true; }
        });
        const archiveSnapshot = JSON.stringify({ projects: visibleArchivedProjects, orders: gtOrders });
        if (section.dataset.archiveSnapshot === archiveSnapshot) {
            if (typeof window.markArchivedProjectsViewClean === 'function') window.markArchivedProjectsViewClean();
            return;
        }
        section.dataset.archiveSnapshot = archiveSnapshot;
        const totalCount = visibleArchivedProjects.length + gtOrders.length;
        if (totalCount === 0) {
            section.innerHTML = `
                <div class="archive-shell is-empty">
                    <button type="button" class="archive-toggle" onclick="toggleArchive()">
                        <span class="archive-toggle-label">${t.archiveTitle} (0)</span>
                        <span class="archive-toggle-arrow">▼</span>
                    </button>
                </div>
            `;
            if (typeof window.markArchivedProjectsViewClean === 'function') window.markArchivedProjectsViewClean();
            return;
        }
        let html = `
            <div class="archive-shell">
                <button type="button" class="archive-toggle" onclick="toggleArchive()" id="archive-toggle">
                    <span class="archive-toggle-label">${t.archiveTitle} (${totalCount})</span>
                    <span class="archive-toggle-arrow">▼</span>
                </button>
                <div id="archive-list" class="archive-list is-collapsed">
        `;
        if (gtOrders.length) {
            html +=
                '<div class="guaranteed-orders-section archive-gt-orders">' +
                    '<h3 class="guaranteed-orders-section__title">' +
                        window.escapeHTML(getProjectUiText('gtOrdersSectionTitle', 'Private Testing')) +
                    '</h3>' +
                    '<div class="guaranteed-orders-section__list">' +
                        gtOrders.map(function (order) {
                            return buildGuaranteedOrderCardHtml(order, { archived: true });
                        }).join('') +
                    '</div>' +
                '</div>';
        }
        visibleArchivedProjects.forEach((project) => {
            const modeLabel = project.mode === 'bounty' ? t.modeBounty : project.mode === 'hybrid' ? t.modeHybrid : t.modeMutual;
            const archiveName = project.name || window.t('unknownLabel', {}, lang);
            const safeArchiveName = window.escapeHTML(archiveName);
            const archiveSubtitleHtml = buildProjectCardSubtitle(project, { interactive: false });
            const langBadge = (project.target_lang && project.target_lang !== 'ALL') ? getLangBadge(project.target_lang) : '';
            const afkChip = project.archive_reason === 'afk' ? '<span class=\"meta-chip accent-red\">' + t.archivedAfkOwnerChip + '</span>' : '';
            const isBlocked = !!(project.is_blocked || project.blocked_at || project.archive_reason === 'policy_blocked');
            const blockedChip = isBlocked
                ? '<span class="archive-meta-chip archive-meta-chip-blocked">' + window.escapeHTML(window.t('appRemovedFromPublication', {}, lang)) + '</span>'
                : '';
            const runIterationChip = buildRunIterationChip(project, 'archive-meta-chip');
            html += `
                <div class="card archive-card" id="archive-card-${project.app_id}" data-archive-project-id="${project.app_id}">
                    <div class="card-header archive-card-header">
                        ${renderIcon(archiveName, project.icon_url)}
                        <div class="card-info">
                            <div class="card-title notranslate">${safeArchiveName}</div>
                            ${archiveSubtitleHtml}
                        </div>
                        ${langBadge ? `<div style="display:flex; align-items:center; gap:6px; margin-left: 8px;">${langBadge}</div>` : ''}
                    </div>
                    <div class="archive-meta-row">
                        <span class="archive-meta-chip">${modeLabel}</span>
                        ${runIterationChip}
                        ${afkChip}
                        ${blockedChip}
                        <span class="archive-meta-chip">👥 ${project.total_testers}</span>
                        <span class="archive-meta-chip">✅ ${project.total_checkins}</span>
                        <span class="archive-meta-chip">🆕 ${project.feedback_new_count || 0}</span>
                    </div>
                    ${isBlocked ? `
                    <div class="archive-blocked-note">${window.escapeHTML(window.t('blockedAppActionForbidden', {}, lang))}</div>
                    <div style="margin-top: 10px;">${buildProjectFeedbackButton(project.app_id, project.feedback_total_count || 0, project.feedback_new_count || 0, true)}</div>
                    ` : `
                    <div style="margin-top: 10px; display: flex; flex-direction: column; gap: 8px;">
                        ${typeof window.buildTestingControlEntryButton === 'function' ? window.buildTestingControlEntryButton(project.app_id, true) : ''}
                        <button class="btn btn-secondary" style="width: 100%; background-color: rgba(52, 199, 89, 0.12); color: var(--text-color); border: 1px solid rgba(52, 199, 89, 0.24);" onclick="openRestartArchivedModal(${project.app_id})">
                            ${window.escapeHTML(t.archiveRestartBtn)}
                        </button>
                        <button class="btn btn-secondary archive-transfer-btn" style="width: 100%;" onclick="openProjectTransferModal(${project.app_id})">
                            ${window.escapeHTML(t.transferOwnershipBtn)}
                        </button>
                        <div class="action-row" style="margin-top: 0;">
                            <div style="flex: 1;">${buildProjectFeedbackButton(project.app_id, project.feedback_total_count || 0, project.feedback_new_count || 0, true)}</div>
                            <button class="btn archive-delete-btn" style="flex: 1;"
                                onclick="confirmHardDelete(${project.app_id}, '${escapeInlineJsString(archiveName)}')">
                                ${t.archiveDeletePermanent}
                            </button>
                        </div>
                    </div>
                    `}
                </div>`;
        });
        html += `
                </div>
            </div>
        `;
        section.innerHTML = html;
        if (keepArchiveOpen) {
            const archiveList = section.querySelector('.archive-list');
            const archiveToggle = section.querySelector('.archive-toggle');
            if (archiveList) archiveList.classList.remove('is-collapsed');
            if (archiveToggle) {
                archiveToggle.classList.add('is-open');
                const arrow = archiveToggle.querySelector('.archive-toggle-arrow');
                if (arrow) arrow.textContent = '▲';
            }
        }
        if (typeof window.markArchivedProjectsViewClean === 'function') window.markArchivedProjectsViewClean();
    }

    paintArchive(_gtArchivedOrdersCache || []);
    loadArchivedGuaranteedOrders(!!force).then(function (orders) {
        if (!document.getElementById('archive-section')) return;
        paintArchive(orders);
    }).catch(function () {
        paintArchive(_gtArchivedOrdersCache || []);
    });
}

function toggleArchive() {
    const list = document.getElementById('archive-list');
    const toggle = document.getElementById('archive-toggle');
    if (!list) return;
    const isCollapsed = list.classList.contains('is-collapsed');
    list.classList.toggle('is-collapsed', !isCollapsed);
    if (toggle) {
        toggle.classList.toggle('is-open', isCollapsed);
        const arrow = toggle.querySelector('.archive-toggle-arrow');
        if (arrow) {
            arrow.textContent = isCollapsed ? '▲' : '▼';
        }
    }
}

function copyGroupUrl(url) {
    navigator.clipboard.writeText(url).then(() => {
        if (tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
        if (tg.showAlert) tg.showAlert(t.copied);
    }).catch((error) => console.error('Copy failed', error));
}

function showScreenshotDayAlert() {
    var message = typeof window.tInternalCheckinCopy === 'function'
        ? window.tInternalCheckinCopy('screenshotDayOwnerAlert', 'screenshotDayOwnerAlertProof')
        : t.screenshotDayOwnerAlert;
    if (tg.showAlert) tg.showAlert(message);
    else alert(message);
}

function showVisibilityToast() {
    if (tg.HapticFeedback) tg.HapticFeedback.selectionChanged();
    showToast(t.visibilityHint);
}

function renderVisibilityModeModal() {
    const body = document.getElementById('visibility-mode-modal-body');
    const hint = document.getElementById('visibility-mode-modal-hint');
    if (!body) return;

    const project = myProjects.find(function(item) {
        return Number(item.id) === Number(_visibilityModalProjectId || 0);
    });
    if (!project) {
        body.innerHTML = '';
        if (hint) hint.innerText = '';
        return;
    }

    const safeProjectName = String(project.name || window.t('unknownLabel', {}, lang));
    const currentMode = getProjectVisibilityMeta(project).mode;
    const options = [
        {
            mode: 'public',
            icon: '🌍',
            title: window.t('visibilityModePublicTitle', {}, lang),
            desc: window.t('visibilityModePublicDesc', {}, lang),
            tone: 'is-public'
        },
        {
            mode: 'hidden_manual',
            icon: '🙈',
            title: window.t('visibilityModeHiddenTitle', {}, lang),
            desc: window.t('visibilityModeHiddenDesc', {}, lang),
            tone: 'is-hidden'
        },
        {
            mode: 'isolated',
            icon: '🔒',
            title: window.t('visibilityModeIsolatedTitle', {}, lang),
            desc: window.t('visibilityModeIsolatedDesc', {}, lang),
            tone: 'is-isolated'
        }
    ];

    if (hint) {
        hint.innerText = window.t('visibilityModalHint', { name: safeProjectName }, lang);
    }

    body.innerHTML = options.map(function(option) {
        const isActive = option.mode === currentMode;
        const isDisabled = _visibilityModalSubmitting || isActive;
        const footerText = _visibilityModalSubmitting && isActive
            ? window.t('visibilityModeUpdating', {}, lang)
            : (isActive ? window.t('visibilityModeCurrent', {}, lang) : window.t('visibilityModeApply', {}, lang));
        return `
            <button
                type="button"
                class="visibility-option-card ${option.tone}${isActive ? ' is-active' : ''}"
                onclick="applyVisibilityModeFromModal('${option.mode}')"
                ${isDisabled ? 'disabled' : ''}
            >
                <div class="visibility-option-card__head">
                    <div class="visibility-option-card__title">${window.escapeHTML(option.icon + ' ' + option.title)}</div>
                    ${isActive ? `<span class="visibility-option-card__badge">${window.escapeHTML(window.t('visibilityModeCurrentBadge', {}, lang))}</span>` : ''}
                </div>
                <div class="visibility-option-card__desc">${window.escapeHTML(option.desc)}</div>
                <div class="visibility-option-card__footer">${window.escapeHTML(footerText)}</div>
            </button>
        `;
    }).join('');
}

function openVisibilityModeModal(projectId, event) {
    if (event) {
        event.preventDefault();
        event.stopPropagation();
    }
    _visibilityModalProjectId = Number(projectId || 0);
    _visibilityModalSubmitting = false;
    renderVisibilityModeModal();
    const modal = document.getElementById('visibility-mode-modal');
    if (modal) modal.classList.add('active');
    if (tg.HapticFeedback) tg.HapticFeedback.impactOccurred('light');
}

function closeVisibilityModeModal(event) {
    const modal = document.getElementById('visibility-mode-modal');
    if (!modal) return;
    if (event && event.target !== modal) return;
    modal.classList.remove('active');
    _visibilityModalProjectId = 0;
    _visibilityModalSubmitting = false;
}

async function applyVisibilityModeFromModal(mode) {
    if (_visibilityModalSubmitting || !_visibilityModalProjectId || typeof window.setProjectVisibilityMode !== 'function') {
        return;
    }
    _visibilityModalSubmitting = true;
    renderVisibilityModeModal();
    try {
        const result = await window.setProjectVisibilityMode(_visibilityModalProjectId, mode);
        if (result) {
            showToast(window.t('visibilityModeSaved', {}, lang));
            closeVisibilityModeModal();
        }
    } finally {
        _visibilityModalSubmitting = false;
        const modal = document.getElementById('visibility-mode-modal');
        if (modal && modal.classList.contains('active')) {
            renderVisibilityModeModal();
        }
    }
}

function formatMassInviteRemaining(remainingMs) {
    var safeMs = Math.max(0, Number(remainingMs || 0));
    var totalSeconds = Math.ceil(safeMs / 1000);
    var hours = Math.floor(totalSeconds / 3600);
    var minutes = Math.floor((totalSeconds % 3600) / 60);
    var seconds = totalSeconds % 60;
    return String(hours).padStart(2, '0') + ':' + String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0');
}

function getProjectMassInviteMeta(project) {
    var mode = String(project && project.mode || 'mutual').toLowerCase();
    var isEligibleMode = mode === 'mutual' || mode === 'hybrid';
    var testers = Array.isArray(project && project.testers) ? project.testers : [];
    var activeMutualTesters = testers.filter(function(tester) {
        return String(tester && tester.join_type || 'invite').toLowerCase() !== 'bounty';
    }).length;
    var limitMutual = Math.max(0, Number(project && project.limit_mutual || 0));
    var neededSlots = Math.max(0, limitMutual - activeMutualTesters);
    var maxRecipients = neededSlots > 0 ? neededSlots * 2 : 0;
    var parsedLastInvite = (typeof _parseMassInviteTimestamp === 'function')
        ? _parseMassInviteTimestamp(project && project.last_mass_invite_at)
        : Date.parse(project && project.last_mass_invite_at ? project.last_mass_invite_at : '');
    var remainingMs = Number.isFinite(parsedLastInvite)
        ? Math.max(0, (parsedLastInvite + 24 * 60 * 60 * 1000) - Date.now())
        : 0;
    var lastSentCount = Math.max(0, Number(project && project.last_mass_invite_sent_count || 0));

    return {
        isEligibleMode: isEligibleMode,
        activeMutualTesters: activeMutualTesters,
        neededSlots: neededSlots,
        maxRecipients: maxRecipients,
        remainingMs: remainingMs,
        isCooldownActive: remainingMs > 0,
        isAvailable: isEligibleMode && maxRecipients > 0,
        lastSentCount: lastSentCount,
    };
}

async function handleMassInviteAction(projectId) {
    var project = myProjects.find(function(item) {
        return Number(item.id) === Number(projectId);
    });
    if (!project) return;
    if (typeof assertOwnerCanTakeForeignTests === 'function' && !assertOwnerCanTakeForeignTests()) {
        return;
    }

    var projectStatus = String(project.status || project.app_status || '').toLowerCase();
    if (projectStatus === 'pending_completion') {
        showToast(window.t('massInviteSafetyBufferAlert', {}, lang));
        return;
    }

    var meta = getProjectMassInviteMeta(project);
    if (!meta.isAvailable && !meta.isCooldownActive) {
        showToast(window.t('massInviteUnavailable', {}, lang));
        return;
    }

    if (meta.isCooldownActive) {
        if (tg.HapticFeedback) tg.HapticFeedback.impactOccurred('light');
        var confirmed = await new Promise(function(resolve) {
            var message = window.t('massInviteResetConfirm', {}, lang);
            if (tg.showConfirm) {
                tg.showConfirm(message, function(ok) { resolve(!!ok); });
            } else {
                resolve(confirm(message));
            }
        });
        if (!confirmed) return;
        await window.resetMassInviteCooldown(projectId);
        return;
    }

    if (tg.HapticFeedback) tg.HapticFeedback.impactOccurred('medium');
    _launchMassInviteWithEmailGate(project, projectId);
}

function startMassInviteFromModal(projectId) {
    var project = myProjects.find(function(item) {
        return Number(item.id) === Number(projectId);
    });
    if (!project) return;
    var count = currentMassInviteRecipientCount();
    if (count <= 0) {
        showToast(window.t('massInviteNoPool', {}, lang));
        return;
    }
    _launchMassInviteWithEmailGate(project, projectId, count);
}
window.startMassInviteFromModal = startMassInviteFromModal;

function _launchMassInviteWithEmailGate(project, projectId, recipientCount) {
    var count = Math.max(0, Number(recipientCount || currentMassInviteRecipientCount() || 0));
    var run = function() { window.startMassInvite(projectId, count); };

    // EmailTesterModal: the project itself uses manual Email testing → confirm console setup before blasting.
    if (project && String(project.test_mode || 'google_group') === 'email_list' && typeof window.openEmailTesterModal === 'function') {
        window.openEmailTesterModal({
            actionLabel: window.t('emailTesterMassInviteBtn', {}, lang),
            loadEmails: function() {
                return (typeof fetchMassInvitePreviewEmails === 'function')
                    ? fetchMassInvitePreviewEmails(projectId, count)
                    : Promise.resolve({ ok: false, emails: [] });
            },
            onConfirm: run,
        });
        return;
    }

    // Interceptor (Task 3): no tester email → invite the user to add one so manual-mode testers can be reached.
    var currentEmail = (typeof getCurrentUserEmail === 'function') ? getCurrentUserEmail() : String((window.App && window.App.userEmail) || '').trim();
    if (!currentEmail && typeof window.openEmailCollectModal === 'function') {
        window.openEmailCollectModal({
            title: window.t('emailGateMassTitle', {}, lang),
            text: window.t('emailGateMassText', {}, lang),
            primaryLabel: window.t('emailGateSaveLaunchBtn', {}, lang),
            secondaryLabel: window.t('emailGateSkipGroupsBtn', {}, lang),
            onSave: run,
            onSkip: run,
        });
        return;
    }

    run();
}

function openInviteModal(projectId) {
    const previousProjectId = _inviteProjectId;
    _inviteProjectId = projectId;
    if (previousProjectId !== projectId) {
        _inviteMode = 'mutual';
    }
    const project = myProjects.find((item) => item.id === projectId);
    if (!project) return;
    const visibilityMeta = getProjectVisibilityMeta(project);
    const isIsolated = visibilityMeta.mode === 'isolated';
    const isPublished = true;

    const inviteBotUsername = String((window.App && window.App.botUsername) || window.__BOT_USERNAME__ || 'Android12TestersBot').trim().replace(/^@+/, '');
    const buildInviteLink = (mode) => `https://t.me/${inviteBotUsername}?start=${mode === 'mutual' ? 'mutual' : 'app'}_${project.id}`;
    const instrLine = project.instructions ? `\n${t.inviteDescLabel}${project.instructions}` : '';
    const getBlock1Text = (mode) => t.inviteBlock1Text.replace('{name}', project.name).replace('{instr}', instrLine).replace('{link}', buildInviteLink(mode));
    const getBlock2Text = (mode) => {
        const templateKey = mode === 'mutual' ? 'inviteBlock2Text' : 'inviteBlock2TextDirect';
        return window.t(templateKey, { name: project.name, link: buildInviteLink(mode) }, lang);
    };
    const getBlock3Text = (mode) => buildInviteLink(mode);
    const buildCopyButtonHtml = (text) => {
        const baseStyle = 'width:42px;height:42px;font-size:18px;border-radius:12px;flex-shrink:0;';
        if (isIsolated) {
            return `<button class="btn-icon" style="${baseStyle} opacity:0.45; cursor:not-allowed;" disabled>🔒</button>`;
        }
        return `<button class="btn-icon" style="${baseStyle}" onclick="copyAndAction('${escapeForAttr(text)}', 'saved')">📋</button>`;
    };
    const buildActionButtonHtml = (text, label) => {
        const baseStyle = 'width: 100%; background: rgba(51,144,236,0.12); color: var(--link-color); border: none;';
        if (isIsolated) {
            return `<button class="btn" style="${baseStyle} opacity:0.45; cursor:not-allowed;" disabled>${window.escapeHTML(window.t('inviteIsolationDisabledBtn', {}, lang))}</button>`;
        }
        return `<button class="btn" style="${baseStyle}" onclick="copyAndAction('${escapeForAttr(text)}', 'saved')">${window.escapeHTML(label)}</button>`;
    };

    const cardStyle = 'background: var(--secondary-bg-color); border-radius: 12px; padding: 14px; margin-bottom: 12px;';
    const titleStyle = 'font-size: 15px; font-weight: 600; margin-bottom: 10px;';
    const preStyle = 'font-family: monospace; font-size: 12px; color: var(--hint-color); white-space: pre-wrap; word-break: break-word; max-height: 150px; overflow-y: auto; margin-bottom: 12px; line-height: 1.4;';

    const body = document.getElementById('invite-modal-body');

    function renderInviteModalContent() {
        const block1Text = getBlock1Text(_inviteMode);
        const block2Text = getBlock2Text(_inviteMode);
        const block3Text = getBlock3Text(_inviteMode);
        const mutualTabActive = _inviteMode === 'mutual';
        const block2Title = mutualTabActive ? t.inviteBlock2Title : t.inviteBlock2TitleDirect;
        const isolationBannerHtml = isIsolated
            ? `<div class="invite-isolated-banner"><div class="invite-isolated-banner__title">${window.escapeHTML(window.t('inviteIsolationBannerTitle', {}, lang))}</div><div class="invite-isolated-banner__text">${window.escapeHTML(window.t('inviteIsolationBannerText', {}, lang))}</div></div>`
            : '';
        body.innerHTML = `
        ${isolationBannerHtml}
        <div style="${cardStyle}">
            <div style="${titleStyle}">${t.inviteBlock1Title}</div>
            <div style="${preStyle}">${window.escapeHTML(block1Text)}</div>
            <div style="display:flex;gap:8px;">
                <button class="btn" id="invite-publish-btn" style="flex:1; background: rgba(52,199,89,0.15); color: #34c759;" disabled>${window.escapeHTML(t.invitePublishedBtn)}</button>
                ${buildCopyButtonHtml(block1Text)}
            </div>
        </div>
        <div style="display:flex;gap:8px;margin:12px 0 10px;">
            <button class="btn ${mutualTabActive ? 'btn-primary' : ''}" style="flex:1; ${mutualTabActive ? '' : 'background: var(--secondary-bg-color); color: var(--text-color);'}" onclick="window.setInviteMode('mutual')">${window.escapeHTML(window.t('inviteModeMutualTab', {}, lang))}</button>
            <button class="btn ${!mutualTabActive ? 'btn-primary' : ''}" style="flex:1; ${!mutualTabActive ? '' : 'background: var(--secondary-bg-color); color: var(--text-color);'}" onclick="window.setInviteMode('direct')">${window.escapeHTML(window.t('inviteModeDirectTab', {}, lang))}</button>
        </div>
        <div style="${cardStyle}">
            <div style="${titleStyle}">${window.escapeHTML(block2Title)}</div>
            <div style="${preStyle}">${window.escapeHTML(block2Text)}</div>
            ${buildActionButtonHtml(block2Text, t.inviteBlock2Btn)}
        </div>
        <div style="${cardStyle}">
            <div style="${titleStyle}">${t.inviteBlock3Title}</div>
            <div style="${preStyle}">${window.escapeHTML(block3Text)}</div>
            ${buildActionButtonHtml(block3Text, t.inviteBlock3Btn)}
        </div>
    `;
    }

    renderInviteModalContent();

    document.getElementById('t-inviteModalTitle').innerText = t.inviteModalTitle;
    document.getElementById('t-inviteClose').innerText = t.inviteClose;
    document.getElementById('invite-modal').classList.add('active');
}

function escapeForAttr(str) {
    return str.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '&quot;').replace(/\n/g, '\\n').replace(/\r/g, '\\r');
}

function copyAndAction(text, target) {
    const decoded = text.replace(/\\n/g, '\n').replace(/\\'/g, "'").replace(/\\\\/g, '\\');
    navigator.clipboard.writeText(decoded).catch((error) => console.error('Copy failed', error));
    if (tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
    showToast(window.t('inviteCopied', {}, lang));
    if (target === 'exchange') {
        tg.openTelegramLink((window.App && window.App.publicGroupUrl || 'https://t.me/googleplay_console_12testers') + '/2');
    } else if (target === 'share') {
        tg.openTelegramLink('https://t.me/share/url?text=' + encodeURIComponent(decoded));
    }
}

function openCommunityChat(e) {
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
    if (typeof window.openGeneralTopic === 'function') {
        window.openGeneralTopic();
        return;
    }
    const base = (
        (window.App && window.App.publicGroupUrl) ||
        'https://t.me/googleplay_console_12testers'
    ).replace(/\/+$/, '');
    const url = base + '/1';
    if (window.Telegram && window.Telegram.WebApp && typeof window.Telegram.WebApp.openTelegramLink === 'function') {
        window.Telegram.WebApp.openTelegramLink(url);
    } else if (window.tg && typeof window.tg.openTelegramLink === 'function') {
        window.tg.openTelegramLink(url);
    } else {
        window.open(url, '_blank');
    }
}
window.openCommunityChat = openCommunityChat;

async function publishProjectToMarketAction(projectId) {
    if (!projectId) return;
    if (tg.HapticFeedback) tg.HapticFeedback.selectionChanged();
    showToast(window.t('already_published', {}, lang));
}

function setInviteMode(mode) {
    _inviteMode = mode === 'direct' ? 'direct' : 'mutual';
    if (_inviteProjectId) {
        openInviteModal(_inviteProjectId);
    }
}

function closeInviteModal(event) {
    if (event && event.target !== document.getElementById('invite-modal')) return;
    document.getElementById('invite-modal').classList.remove('active');
    _inviteProjectId = null;
    _inviteMode = 'mutual';
}

function openDeleteModal(id) {
    projectToDelete = id;
    const project = myProjects.find(p => p.id === id);
    const infoEl = document.getElementById('delete-dynamic-info');
    const titleEl = document.getElementById('t-deleteModalTitle');
    const labelEl = document.getElementById('t-deleteMessageLabel');
    const messageEl = document.getElementById('delete-message');
    const confirmBtnEl = document.getElementById('t-confirmDeleteBtn');
    let infoHtml = '';

    if (project) {
        const todayDate = new Date(getLocalDate());
        const daysOnPlatform = project.created_at
            ? Math.floor((todayDate.getTime() - new Date(project.created_at).getTime()) / (1000 * 60 * 60 * 24))
            : 0;
        const platformDays = typeof getProjectPlatformDay === 'function'
            ? getProjectPlatformDay(project.created_at)
            : Math.max(1, daysOnPlatform + 1);
        const rawGoogleDay = (_isProjectSyncedSafe(project)
            && typeof getProjectCurrentGoogleDay === 'function')
            ? getProjectCurrentGoogleDay(project, platformDays)
            : platformDays;
        const currentProjectDay = Math.max(1, Number.isFinite(Number(rawGoogleDay)) ? Number(rawGoogleDay) : 1);
        const isEarlyStop = currentProjectDay < 14;
        const testers = project.testers || [];
        const uniqueTestersCount = new Set(testers.map((tr) => tr.tester_id)).size;
        const projectLikes = project.likes || [];
        const canGetOwnerBonus = daysOnPlatform >= 14 && uniqueTestersCount >= 5;

        if (titleEl) {
            titleEl.textContent = window.t(isEarlyStop ? 'deleteModalTitleEarly' : 'deleteModalTitleFinal', {}, lang);
        }
        if (labelEl) {
            labelEl.textContent = window.t(isEarlyStop ? 'deleteMessageLabelEarly' : 'deleteMessageLabelFinal', {}, lang);
        }
        if (messageEl) {
            // Field hint lives in the label; clear placeholder to avoid duplicate text.
            messageEl.placeholder = '';
        }
        if (confirmBtnEl) {
            confirmBtnEl.textContent = window.t(isEarlyStop ? 'confirmDeleteBtnEarly' : 'confirmDeleteBtnFinal', {}, lang);
        }

        infoHtml += '<div class="delete-info-block">' + window.escapeHTML(
            window.t(isEarlyStop ? 'deleteModalDescEarly' : 'deleteModalDescFinal', {}, lang)
        ) + '</div>';
        if (canGetOwnerBonus) {
            infoHtml += '<div class="delete-chip-row"><span class="meta-chip accent-green">' + window.escapeHTML(t.deleteBonusChip) + '</span></div>';
        }

        const overtimeTesters = testers.map((tr) => {
            const overtimeStats = getTesterOvertimeStats(tr);
            const testerRewardTypes = projectLikes
                .filter((like) => like.tester_id === tr.tester_id)
                .map((like) => String(like.type || '').toLowerCase())
                .filter(Boolean);
            const alreadyRewarded = testerRewardTypes.includes('overtime');
            const rewardHistoryLabels = testerRewardTypes
                .filter((type) => type !== 'overtime')
                .map((type) => {
                    if (type === 'good') return window.t('deleteRewardTypeGood', {}, lang);
                    if (type === 'bug') return window.t('deleteRewardTypeBug', {}, lang);
                    return window.t('deleteRewardTypeGeneric', {}, lang);
                })
                .join(' • ');
            return {
                ...tr,
                overtimeCheckins: overtimeStats.overtimeCheckins,
                overtimeSkips: overtimeStats.overtimeSkips,
                overtimeDays: overtimeStats.overtimeDays,
                alreadyRewarded,
                rewardHistoryLabels,
            };
        }).filter((tr) => tr.overtimeCheckins > 0);

        if (overtimeTesters.length > 0) {
            const totalOvertimeDays = overtimeTesters.reduce((acc, item) => acc + (item.overtimeDays || 0), 0);
            const radioHtml = ['<label class="delete-overtime-radio">' +
                '<input type="radio" name="delete-overtime-tester" value="" checked>' +
                '<span class="delete-overtime-radio-body">' +
                    '<span class="delete-overtime-item-name">' + window.escapeHTML(window.t('deleteOvertimeSelectNone', {}, lang)) + '</span>' +
                '</span>' +
            '</label>']
                .concat(overtimeTesters.map((tr) => {
                const name = tr.username ? '@' + window.escapeHTML(tr.username.replace('@', '')) : window.escapeHTML(window.t('idLabel', { id: tr.tester_id }));
                return '<label class="delete-overtime-radio' + (tr.alreadyRewarded ? ' is-disabled' : '') + '">' +
                    '<input type="radio" name="delete-overtime-tester" value="' + tr.tester_id + '"' + (tr.alreadyRewarded ? ' disabled' : '') + '>' +
                    '<span class="delete-overtime-radio-body">' +
                        '<span class="delete-overtime-item-name">' + name + '</span>' +
                        '<span class="delete-overtime-item-meta">' + window.escapeHTML(window.t('deleteOvertimeTesterStats', { checkins: tr.overtimeCheckins, skips: tr.overtimeSkips }, lang)) + '</span>' +
                        (tr.rewardHistoryLabels
                            ? '<span class="delete-overtime-item-meta">' + window.escapeHTML(window.t('deleteRewardHistory', { types: tr.rewardHistoryLabels }, lang)) + '</span>'
                            : '') +
                        (tr.alreadyRewarded
                            ? '<span class="delete-overtime-item-meta">' + window.escapeHTML(window.t('deleteOvertimeAlreadyRewarded', {}, lang)) + '</span>'
                            : '') +
                    '</span>' +
                    '<span class="meta-chip accent-purple">' + window.escapeHTML(window.t('deleteOvertimeDayChip', { count: tr.overtimeDays || tr.overtimeCheckins }, lang)) + '</span>' +
                '</label>';
            })).join('');

            infoHtml += '<div class="delete-info-block overtime">' +
                '<div style="font-weight:600;margin-bottom:6px;">' + window.escapeHTML(t.deleteOvertimeTitle) + '</div>' +
                '<div style="color:var(--hint-color);">' + window.escapeHTML(t.deleteOvertimeDesc) + '</div>' +
                '<div style="margin-top:8px;font-size:12px;color:var(--hint-color);">' + window.escapeHTML(window.t('deleteOvertimeSummary', { count: totalOvertimeDays })) + '</div>' +
                '<div class="delete-overtime-radio-list">' + radioHtml + '</div>' +
            '</div>';
        }
    }

    infoEl.innerHTML = infoHtml;
    document.getElementById('delete-modal').classList.add('active');
    document.getElementById('delete-message').focus();
}

function closeDeleteModal(event) {
    if (event && event.target !== document.getElementById('delete-modal')) return;
    document.getElementById('delete-modal').classList.remove('active');

    setTimeout(() => {
        document.getElementById('delete-message').value = '';
        document.getElementById('delete-dynamic-info').innerHTML = '';
        projectToDelete = null;
    }, 300);
}

/* ── Add Project: Progressive Disclosure state & helpers ───── */
window.addProjectFlow = window.addProjectFlow || {
    emailCopied: false,
    isEmailCopied: false,
    isConsoleOpened: false,
    isChecklistRevealed: false,
    setupFocusStage: 'copy',
    emailMode: false
};
window.editProjectFlow = window.editProjectFlow || { emailMode: false };
window.editAccessFlow = window.editAccessFlow || {
    uiMode: 'view',
    mode: 'standard_group',
    initialMode: 'standard_group',
    currentGroupUrl: '',
    initialGroupUrl: '',
    isEmailCopied: false,
    isConsoleOpened: false,
    isChecklistRevealed: false,
    setupFocusStage: 'copy',
    checklist: { email: false, countries: false, review: false },
    migrationWarnShown: false
};

var _addSetupChecklistTimer = null;
var _editSetupChecklistTimer = null;

function _clearAddSetupChecklistTimer() {
    if (_addSetupChecklistTimer) {
        clearTimeout(_addSetupChecklistTimer);
        _addSetupChecklistTimer = null;
    }
}

function _clearEditSetupChecklistTimer() {
    if (_editSetupChecklistTimer) {
        clearTimeout(_editSetupChecklistTimer);
        _editSetupChecklistTimer = null;
    }
}

function _scheduleAddChecklistReveal() {
    _clearAddSetupChecklistTimer();
    _addSetupChecklistTimer = setTimeout(function () {
        _addSetupChecklistTimer = null;
        var flow = window.addProjectFlow || {};
        if (flow.isEmailCopied && !flow.isChecklistRevealed) {
            flow.isChecklistRevealed = true;
            syncStandardGroupUiState();
            evaluateAddStages();
        }
    }, 5000);
}

function _scheduleEditChecklistReveal() {
    _clearEditSetupChecklistTimer();
    _editSetupChecklistTimer = setTimeout(function () {
        _editSetupChecklistTimer = null;
        var flow = window.editAccessFlow || {};
        if (flow.isEmailCopied && !flow.isChecklistRevealed) {
            flow.isChecklistRevealed = true;
            syncEditStandardGroupUiState();
            updateEditSaveButtonState();
        }
    }, 5000);
}

window.AccessSetupManager = window.AccessSetupManager || {
    _defaultGroupUrl: function() {
        return String(window.DEFAULT_GOOGLE_GROUP_URL || 'https://groups.google.com/g/google-play-dev-test').trim();
    },
    _standardEmail: function() {
        return 'google-play-dev-test@googlegroups.com';
    },
    _normalizeGroupUrl: function(url) {
        return String(url || '').trim().replace(/\/+$/, '').toLowerCase();
    },
    isDefaultGroup: function(url) {
        return this._normalizeGroupUrl(url) === this._normalizeGroupUrl(this._defaultGroupUrl());
    },
    initEdit: function(project) {
        var testMode = String(project && project.test_mode || 'google_group').toLowerCase();
        var groupUrl = String(project && project.google_group_url || '').trim();
        var mode = 'standard_group';
        if (testMode === 'email_list') mode = 'email_list';
        else if (groupUrl && !this.isDefaultGroup(groupUrl)) mode = 'custom_group';
        window.editAccessFlow = {
            uiMode: 'view',
            mode: mode,
            initialMode: mode,
            currentGroupUrl: mode === 'custom_group' ? groupUrl : '',
            initialGroupUrl: groupUrl,
            isEmailCopied: false,
            isConsoleOpened: false,
            isChecklistRevealed: false,
            setupFocusStage: 'copy',
            checklist: { email: false, countries: false, review: false },
            migrationWarnShown: false
        };
        _clearEditSetupChecklistTimer();
        if (window.editProjectFlow) {
            window.editProjectFlow.emailMode = mode === 'email_list';
        }
    },
    getEditFlow: function() {
        return window.editAccessFlow || {};
    },
    isChecklistComplete: function() {
        var flow = this.getEditFlow();
        var checklist = flow.checklist || {};
        return !!(checklist.email && checklist.countries && checklist.review);
    },
    isChecklistVisible: function() {
        var flow = this.getEditFlow();
        return flow.mode === 'standard_group';
    },
    canSaveEdit: function() {
        var flow = this.getEditFlow();
        if (flow.uiMode !== 'edit') return true;
        if (flow.mode === 'standard_group') return this.isChecklistComplete();
        return true;
    },
    getEditPayload: function() {
        var flow = this.getEditFlow();
        var mode = flow.mode || 'standard_group';
        if (mode === 'email_list') {
            return {
                test_mode: 'email_list',
                google_group_url: null,
                canSave: this.canSaveEdit(),
                mode: mode,
                uiMode: flow.uiMode || 'view'
            };
        }
        if (mode === 'custom_group') {
            return {
                test_mode: 'google_group',
                google_group_url: String(flow.currentGroupUrl || '').trim(),
                canSave: this.canSaveEdit(),
                mode: mode,
                uiMode: flow.uiMode || 'view'
            };
        }
        return {
            test_mode: 'google_group',
            google_group_url: this._defaultGroupUrl(),
            canSave: this.canSaveEdit(),
            mode: mode,
            uiMode: flow.uiMode || 'view'
        };
    },
    serializeEdit: function() {
        var flow = this.getEditFlow();
        return {
            uiMode: flow.uiMode || 'view',
            mode: flow.mode || 'standard_group',
            currentGroupUrl: String(flow.currentGroupUrl || ''),
            isEmailCopied: !!flow.isEmailCopied,
            isConsoleOpened: !!flow.isConsoleOpened,
            checklist: {
                email: !!(flow.checklist && flow.checklist.email),
                countries: !!(flow.checklist && flow.checklist.countries),
                review: !!(flow.checklist && flow.checklist.review),
            }
        };
    }
};

window.addWizardState = window.addWizardState || { focusStep: 1, unlockedStep: 1 };

function _syncWizardStepSubtitle(step) {
    const subtitle = document.getElementById('wizard-step-subtitle');
    if (!subtitle) return;
    const key = 'wizardStepSubtitle' + (step === 2 || step === 3 ? step : 1);
    // Keep data-i18n in sync so a language switch re-renders the right step.
    subtitle.dataset.i18n = key;
    if (window.t) subtitle.textContent = window.t(key, {}, window.currentLang);
}

function _getWizardUnlockedStep() {
    return Math.max(1, Math.min(3, Number((window.addWizardState && window.addWizardState.unlockedStep) || 1)));
}

function _extractPackageNameFromPlayInput() {
    const raw = (document.getElementById('app-package').value || '').trim();
    if (!raw) return '';
    try {
        if (raw.includes('play.google.com')) {
            const parsed = new URL(raw).searchParams.get('id');
            if (parsed) return parsed.trim();
        }
    } catch (e) { /* noop */ }
    return raw;
}

function _setWizardContinueLoading(btn, loading) {
    if (!btn) return;
    if (loading) {
        if (!btn.dataset.originalText) btn.dataset.originalText = btn.textContent;
        btn.textContent = '...';
        btn.disabled = true;
        btn.classList.add('is-loading');
    } else {
        if (btn.dataset.originalText) btn.textContent = btn.dataset.originalText;
        btn.disabled = false;
        btn.classList.remove('is-loading');
    }
}

async function _checkPackageDuplicate(packageName) {
    const normalized = String(packageName || '').trim();
    if (!normalized) return { code: 'invalid_play_link' };

    const apiBase = (window.App && window.App.API_BASE) || window.API_BASE || '';
    const userId = (window.App && window.App.userId) || window.userId || 0;
    const initData = getTelegramInitDataRaw();

    try {
        const response = await fetch(apiBase + '/projects/check-package', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                owner_id: userId,
                package_name: normalized,
                init_data: initData,
            }),
        });
        const result = await response.json();
        if (response.ok && result && result.status === 'ok') return null;
        return { code: getBackendErrorCode(result) || 'database_error', details: result && result.details };
    } catch (e) {
        console.error('Package duplicate check failed:', e);
        return { code: 'network_error' };
    }
}

function _getSavedUserTesterEmail() {
    const fromHelper = (typeof getCurrentUserEmail === 'function') ? getCurrentUserEmail() : '';
    const fromApp = String((window.App && window.App.userEmail) || '').trim();
    const fromState = String((window.App && window.App.state && window.App.state._userEmail) || '').trim();
    const raw = String(fromHelper || fromApp || fromState || '').trim();
    return (typeof canonicalizeTesterEmail === 'function') ? canonicalizeTesterEmail(raw) : raw;
}

function _editEmailPreferenceChecked(savedEmail) {
    if (window.App && typeof window.App.emailProjectsEnabled === 'boolean') {
        return window.App.emailProjectsEnabled;
    }
    const project = (typeof myProjects !== 'undefined' ? myProjects : []).find(function(item) {
        return Number(item && item.id) === Number(typeof projectToEdit !== 'undefined' ? projectToEdit : 0);
    });
    if (project && typeof project.accepts_email_testers === 'boolean') {
        return project.accepts_email_testers === true;
    }
    return !!savedEmail;
}

function _syncEditEmailTestersBoxVisibility() {
    const editEmailBox = document.getElementById('edit-add-email-testers-box');
    if (!editEmailBox) return;
    const savedEmail = _getSavedUserTesterEmail();
    const acceptsBox = document.getElementById('edit-app-accepts-email-testers');
    const testerEmail = document.getElementById('edit-app-tester-email');
    const accepts = _editEmailPreferenceChecked(savedEmail);

    editEmailBox.hidden = false;
    editEmailBox.style.removeProperty('display');
    if (acceptsBox) acceptsBox.checked = accepts;
    if (testerEmail) testerEmail.value = savedEmail || '';
    editEmailBox.classList.toggle('is-expanded', accepts);
    _updateEditTesterEmailValidIcon();
}

function _syncAddEmailTestersBoxVisibility() {
    const addEmailBox = document.getElementById('add-email-testers-box');
    if (!addEmailBox) return;
    const savedEmail = _getSavedUserTesterEmail();
    if (savedEmail) {
        addEmailBox.style.display = 'none';
        const acceptsBox = document.getElementById('app-accepts-email-testers');
        const testerEmail = document.getElementById('app-tester-email');
        if (acceptsBox) acceptsBox.checked = true;
        if (testerEmail) testerEmail.value = savedEmail;
        return;
    }
    addEmailBox.style.removeProperty('display');
}

function _resolveWizardIconUrl(iconUrl) {
    if (typeof resolveIconUrl === 'function') return resolveIconUrl(iconUrl);
    return iconUrl || '';
}

function _applyMainIconPreview(url, hasIcon) {
    const picker = document.getElementById('app-icon-picker');
    const preview = document.getElementById('app-icon-preview');
    const placeholder = document.getElementById('app-icon-placeholder');
    if (!picker || !preview) return;

    picker.classList.toggle('has-icon', hasIcon);
    if (hasIcon && url) {
        preview.onerror = function () { onAppIconPreviewError(); };
        preview.onload = function () {
            preview.style.display = 'block';
            preview.style.visibility = 'visible';
            picker.classList.add('has-icon');
            if (placeholder) placeholder.style.display = 'none';
        };
        preview.src = url;
        preview.style.display = 'block';
        preview.style.visibility = 'visible';
        if (placeholder) placeholder.style.display = 'none';
    } else {
        preview.onload = null;
        preview.onerror = null;
        preview.removeAttribute('src');
        preview.style.display = 'none';
        preview.style.visibility = '';
        if (placeholder) placeholder.style.display = '';
    }
}

function _preloadIconUrl(url) {
    if (window.API_USES_NGROK && url && url.indexOf('telegram-media') !== -1 && typeof fetchNgrokSafeImageUrl === 'function') {
        return fetchNgrokSafeImageUrl(url).then(function (safeUrl) {
            return new Promise(function (resolve) {
                if (!safeUrl) { resolve(false); return; }
                const img = new Image();
                img.onload = function () { resolve(true); };
                img.onerror = function () { resolve(false); };
                img.src = safeUrl;
            });
        });
    }
    return new Promise(function (resolve) {
        if (!url) { resolve(false); return; }
        const img = new Image();
        img.onload = function () { resolve(true); };
        img.onerror = function () { resolve(false); };
        img.src = url;
    });
}

function _updateAddPlayLinkValidationUi() {
    const input = document.getElementById('app-package');
    if (!input) return;
    const value = (input.value || '').trim();
    const currentPackage = typeof _extractPackageNameFromPlayInput === 'function'
        ? String(_extractPackageNameFromPlayInput() || '').trim()
        : value;

    if (!value) {
        input.classList.remove('field-error');
        if (typeof _clearProjectPackageError === 'function') _clearProjectPackageError();
        if (typeof _clearPackageConflictState === 'function') _clearPackageConflictState();
        return;
    }

    if (typeof _packageConflictState === 'object' && _packageConflictState && _packageConflictState.packageName) {
        if (currentPackage !== _packageConflictState.packageName) {
            if (typeof _clearPackageConflictState === 'function') _clearPackageConflictState();
        } else if (typeof _setPackageConflictReopenVisible === 'function') {
            _setPackageConflictReopenVisible(true);
        }
    }

    if (isAddPlayLinkValid()) {
        input.classList.remove('field-error');
        // Keep conflict reopen chip if this package still conflicts; only clear invalid-link errors.
        if (!_packageConflictState || !_packageConflictState.packageName || currentPackage !== _packageConflictState.packageName) {
            if (typeof _clearProjectPackageError === 'function') _clearProjectPackageError();
        }
        return;
    }

    input.classList.add('field-error');
    if (typeof _showProjectPackageError === 'function') {
        _showProjectPackageError('invalidPlayLink');
    }
}

function _revokeAppIconBlobUrl() {
    const flow = window.addProjectFlow;
    if (flow && flow.iconBlobUrl) {
        try { URL.revokeObjectURL(flow.iconBlobUrl); } catch (e) { /* noop */ }
        flow.iconBlobUrl = null;
    }
}

function _ensureOptionalSettingsExpanded() {
    const card = document.getElementById('wizard-optional-card');
    if (!card) return;
    card.classList.add('is-expanded');
    const head = card.querySelector('.wizard-optional-card__head');
    if (head) head.setAttribute('aria-expanded', 'true');
}

function _scrollWizardToSection(sectionId) {
    const section = document.getElementById(sectionId);
    if (!section) return;
    const body = document.getElementById('wizard-body');
    if (body) {
        const header = document.querySelector('.wizard-header');
        const headerH = header ? header.offsetHeight : 0;
        const top = section.offsetTop - headerH - 8;
        body.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }
    if (typeof section.scrollIntoView === 'function') {
        section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
}

function updateWizardProgress() {
    const unlocked = _getWizardUnlockedStep();
    const focusStep = (window.addWizardState && window.addWizardState.focusStep) || 1;

    [1, 2, 3].forEach(function (step) {
        const item = document.querySelector('.wizard-progress__item[data-wizard-step="' + step + '"]');
        const dot = document.getElementById('wizard-dot-' + step);
        if (!item || !dot) return;

        const isComplete = step < unlocked;
        const isCurrent = step === focusStep;

        item.classList.toggle('is-complete', isComplete && !isCurrent);
        item.classList.toggle('is-current', isCurrent);

        if (isComplete && !isCurrent) {
            dot.textContent = '✓';
        } else {
            dot.textContent = String(step);
        }
    });

    const line1 = document.getElementById('wizard-line-1');
    const line2 = document.getElementById('wizard-line-2');
    if (line1) line1.classList.toggle('is-complete', unlocked >= 2);
    if (line2) line2.classList.toggle('is-complete', unlocked >= 3);

    _syncWizardStepSubtitle(focusStep);

    document.querySelectorAll('.wizard-section').forEach(function (el) {
        el.classList.remove('wizard-section--current');
    });
    const currentSection = document.getElementById('add-stage-' + focusStep);
    if (currentSection) currentSection.classList.add('wizard-section--current');
}

async function wizardContinue(step) {
    if (step === 1) {
        if (!isAddPlayLinkValid()) return;
        const btn = document.getElementById('add-continue-1');
        _setWizardContinueLoading(btn, true);
        if (typeof _clearProjectPackageError === 'function') _clearProjectPackageError();

        try {
            const packageName = _extractPackageNameFromPlayInput();
            const conflict = await _checkPackageDuplicate(packageName);
            if (_extractPackageNameFromPlayInput() !== packageName) return;
            if (conflict) {
                if (!_handleProjectCreateConflict(conflict.code, conflict.details)) _showProjectPackageError(conflict.code);
                _markAddFieldError(document.getElementById('app-package'));
                return;
            }
            _clearPackageConflictState();
            window.addWizardState.unlockedStep = 2;
            window.addWizardState.focusStep = 2;
            evaluateAddStages();
            updateWizardProgress();
            _scrollWizardToSection('add-stage-2');
        } finally {
            _setWizardContinueLoading(btn, false);
        }
        return;
    }
    if (step === 2) {
        if (!isAddStage2Complete()) return;
        window.addWizardState.unlockedStep = 3;
        window.addWizardState.focusStep = 3;
        _ensureOptionalSettingsExpanded();
        evaluateAddStages();
        updateWizardProgress();
        _scrollWizardToSection('add-stage-3');
    }
}

function toggleWizardOptionalCard() {
    const card = document.getElementById('wizard-optional-card');
    if (!card) return;
    const willExpand = !card.classList.contains('is-expanded');
    card.classList.toggle('is-expanded', willExpand);
    const head = card.querySelector('.wizard-optional-card__head');
    if (head) head.setAttribute('aria-expanded', willExpand ? 'true' : 'false');
}

function syncAppIconPickerUi() {
    const iconInput = document.getElementById('app-icon');
    const picker = document.getElementById('app-icon-picker');
    const preview = document.getElementById('app-icon-preview');
    const placeholder = document.getElementById('app-icon-placeholder');
    const removeBtn = document.getElementById('icon-picker-remove-btn');
    const pickerPreviewWrap = document.getElementById('icon-picker-preview-wrap');
    const pickerPreviewImg = document.getElementById('icon-picker-preview-img');
    const pickerPreviewName = document.getElementById('icon-picker-preview-name');
    const playValidIcon = document.getElementById('play-link-valid-icon');

    if (playValidIcon) {
        playValidIcon.classList.toggle('is-visible', isAddPlayLinkValid());
    }

    const rawUrl = iconInput ? (iconInput.value || '').trim() : '';
    const blobUrl = window.addProjectFlow && window.addProjectFlow.iconBlobUrl;
    const url = _resolveWizardIconUrl(blobUrl || rawUrl);
    const hasIcon = !!url;

    _applyMainIconPreview(url, hasIcon);
    if (removeBtn) removeBtn.style.display = hasIcon ? '' : 'none';

    if (pickerPreviewWrap && pickerPreviewImg) {
        if (hasIcon) {
            pickerPreviewWrap.style.display = 'flex';
            pickerPreviewImg.onerror = function () {
                if (window.addProjectFlow && window.addProjectFlow.iconBlobUrl) return;
                pickerPreviewWrap.style.display = 'none';
                pickerPreviewImg.removeAttribute('src');
            };
            pickerPreviewImg.src = url;
        } else {
            pickerPreviewWrap.style.display = 'none';
            pickerPreviewImg.removeAttribute('src');
        }
    }
    if (pickerPreviewName) {
        const appName = (document.getElementById('app-name').value || '').trim();
        pickerPreviewName.textContent = appName || 'App';
    }
}

function onAppIconInput() {
    syncAppIconPickerUi();
}

function onAppIconPreviewError() {
    if (window.addProjectFlow && window.addProjectFlow.iconBlobUrl) return;
    const preview = document.getElementById('app-icon-preview');
    if (preview) {
        preview.removeAttribute('src');
        preview.style.display = 'none';
    }
    const picker = document.getElementById('app-icon-picker');
    if (picker) picker.classList.remove('has-icon');
}

async function onAppIconFileSelected(fileInput) {
    const file = fileInput && fileInput.files && fileInput.files[0];
    if (!file) return;

    _revokeAppIconBlobUrl();
    if (!window.addProjectFlow) window.addProjectFlow = {};
    const blobUrl = URL.createObjectURL(file);
    window.addProjectFlow.iconBlobUrl = blobUrl;
    syncAppIconPickerUi();
    closeIconPickerSheet();

    let uploadOk = false;
    try {
        if (typeof handleIconUpload === 'function') {
            await handleIconUpload(fileInput, 'app-icon');
            uploadOk = !!(document.getElementById('app-icon') && (document.getElementById('app-icon').value || '').trim());
        }
    } catch (e) {
        console.error('Icon upload failed:', e);
    }

    if (uploadOk) {
        const serverUrl = _resolveWizardIconUrl((document.getElementById('app-icon').value || '').trim());
        const loaded = await _preloadIconUrl(serverUrl);
        if (loaded) {
            _revokeAppIconBlobUrl();
        }
    }
    syncAppIconPickerUi();
}

function openIconPickerSheet() {
    const overlay = document.getElementById('icon-picker-overlay');
    if (!overlay) return;
    iconPickerShowMenu();
    syncAppIconPickerUi();
    overlay.classList.add('active');
    if (typeof syncTelegramBackButton === 'function') syncTelegramBackButton();
}

var _androidVersionPickerScope = 'add';
var _androidVersionPickerCallback = null;
var ANDROID_VERSION_PICKER_VALUES = [0, 8, 9, 10, 11, 12, 13, 14, 15];

function normalizeMinAndroidVersion(value) {
    var n = parseInt(value, 10);
    if (!Number.isFinite(n) || n <= 7) return 0;
    if (n > 15) return 15;
    return n;
}

function formatMinAndroidLabel(version) {
    var v = normalizeMinAndroidVersion(version);
    if (v <= 0) return window.t('androidVerAny', {}, lang) || 'Любая';
    return window.t('androidVerPlus', { version: v }, lang) || ('Android ' + v + '+');
}

function setMinAndroidVersion(scope, value) {
    var normalized = normalizeMinAndroidVersion(value);
    var inputId = scope === 'edit' ? 'edit-min-android-version' : 'app-min-android-version';
    var labelId = scope === 'edit' ? 'edit-min-android-label' : 'app-min-android-label';
    var input = document.getElementById(inputId);
    var label = document.getElementById(labelId);
    if (input) input.value = String(normalized);
    if (label) label.textContent = formatMinAndroidLabel(normalized);
    return normalized;
}

function openAndroidVersionPicker(scope, options) {
    options = options || {};
    _androidVersionPickerCallback = typeof options.onSelect === 'function' ? options.onSelect : null;
    _androidVersionPickerScope = scope === 'edit' ? 'edit' : 'add';
    var overlay = document.getElementById('android-version-picker-overlay');
    var list = document.getElementById('android-version-picker-list');
    var title = document.getElementById('android-version-picker-title');
    if (!overlay || !list) return;
    var inputId = _androidVersionPickerScope === 'edit' ? 'edit-min-android-version' : 'app-min-android-version';
    var current = normalizeMinAndroidVersion(_androidVersionPickerCallback ? options.value : (document.getElementById(inputId) || {}).value || 0);
    if (title) {
        title.textContent = window.t('androidVersionPickerTitle', {}, lang) || 'Минимальная версия Android';
    }
    list.innerHTML = ANDROID_VERSION_PICKER_VALUES.map(function (version) {
        var selected = version === current;
        return (
            '<button type="button" class="android-version-option' + (selected ? ' is-selected' : '') + '"' +
                ' onclick="selectAndroidVersion(' + version + ')">' +
                '<span>' + window.escapeHTML(formatMinAndroidLabel(version)) + '</span>' +
                '<span class="android-version-option__mark" aria-hidden="true">' + (selected ? '✓' : '') + '</span>' +
            '</button>'
        );
    }).join('');
    overlay.classList.add('active');
    if (window.tg && window.tg.HapticFeedback) window.tg.HapticFeedback.selectionChanged();
    if (typeof syncTelegramBackButton === 'function') syncTelegramBackButton();
}

function closeAndroidVersionPicker(event) {
    if (event && event.target !== document.getElementById('android-version-picker-overlay')) return;
    var overlay = document.getElementById('android-version-picker-overlay');
    if (!overlay) return;
    overlay.classList.remove('active');
    _androidVersionPickerCallback = null;
    if (typeof syncTelegramBackButton === 'function') syncTelegramBackButton();
}

function selectAndroidVersion(version) {
    var callback = _androidVersionPickerCallback;
    _androidVersionPickerCallback = null;
    if (callback) callback(normalizeMinAndroidVersion(version));
    else setMinAndroidVersion(_androidVersionPickerScope, version);
    if (window.tg && window.tg.HapticFeedback) window.tg.HapticFeedback.selectionChanged();
    var overlay = document.getElementById('android-version-picker-overlay');
    if (overlay) overlay.classList.remove('active');
    if (typeof syncTelegramBackButton === 'function') syncTelegramBackButton();
}

window.normalizeMinAndroidVersion = normalizeMinAndroidVersion;
window.formatMinAndroidLabel = formatMinAndroidLabel;
window.setMinAndroidVersion = setMinAndroidVersion;
window.openAndroidVersionPicker = openAndroidVersionPicker;
window.closeAndroidVersionPicker = closeAndroidVersionPicker;
window.selectAndroidVersion = selectAndroidVersion;

function closeIconPickerSheet(event) {
    if (event && event.target !== document.getElementById('icon-picker-overlay')) return;
    const overlay = document.getElementById('icon-picker-overlay');
    if (!overlay) return;
    overlay.classList.remove('active');
    iconPickerShowMenu();
    syncAppIconPickerUi();
    if (typeof syncTelegramBackButton === 'function') syncTelegramBackButton();
}

function iconPickerShowMenu() {
    const menu = document.getElementById('icon-picker-menu');
    const linkPanel = document.getElementById('icon-picker-link-panel');
    const linkInput = document.getElementById('icon-picker-link-input');
    if (menu) menu.style.display = '';
    if (linkPanel) linkPanel.style.display = 'none';
    if (linkInput) linkInput.value = '';
}

function iconPickerShowLinkInput() {
    const menu = document.getElementById('icon-picker-menu');
    const linkPanel = document.getElementById('icon-picker-link-panel');
    const linkInput = document.getElementById('icon-picker-link-input');
    const iconInput = document.getElementById('app-icon');
    if (menu) menu.style.display = 'none';
    if (linkPanel) linkPanel.style.display = 'block';
    if (linkInput && iconInput) linkInput.value = iconInput.value || '';
    if (linkInput) linkInput.focus();
}

function iconPickerApplyLink() {
    const linkInput = document.getElementById('icon-picker-link-input');
    const iconInput = document.getElementById('app-icon');
    if (!linkInput || !iconInput) return;
    iconInput.value = (linkInput.value || '').trim();
    onAppIconInput();
    closeIconPickerSheet();
}

function iconPickerUpload() {
    const fileInput = document.getElementById('app-icon-file');
    if (fileInput) fileInput.click();
}

function iconPickerRemove() {
    const iconInput = document.getElementById('app-icon');
    const fileInput = document.getElementById('app-icon-file');
    _revokeAppIconBlobUrl();
    if (iconInput) iconInput.value = '';
    if (fileInput) fileInput.value = '';
    onAppIconInput();
    closeIconPickerSheet();
}

function onAddAppNameInput() {
    const input = document.getElementById('app-name');
    const counter = document.getElementById('app-name-counter');
    if (input && counter) {
        counter.textContent = String((input.value || '').length) + '/30';
    }
    syncAppIconPickerUi();
    evaluateAddStages();
}

function togglePlayLinkHelpAccordion() {
    const btn = document.getElementById('play-link-help-btn');
    const accordion = document.getElementById('play-link-help-accordion');
    if (!accordion || !btn) return;
    const isHidden = accordion.style.display === 'none' || !accordion.style.display;
    if (isHidden) {
        accordion.style.display = 'block';
        btn.setAttribute('aria-expanded', 'true');
        btn.classList.add('is-open');
    } else {
        accordion.style.display = 'none';
        btn.setAttribute('aria-expanded', 'false');
        btn.classList.remove('is-open');
    }
}

function openModal() {
    window.addWizardState.focusStep = 1;
    window.addWizardState.unlockedStep = 1;
    document.getElementById('add-modal').classList.add('active');
    document.body.classList.add('wizard-open');
    resetAddFlow();
    renderGroupSection();
    setProjectTargetLang('add', 'ALL');
    updateProjectPricing('add');
    syncAppIconPickerUi();
    onAddAppNameInput();
    _syncAddEmailTestersBoxVisibility();

    evaluateAddStages();
    updateWizardProgress();
    const wizardBody = document.getElementById('wizard-body');
    if (wizardBody) wizardBody.scrollTop = 0;
    if (typeof syncTelegramBackButton === 'function') syncTelegramBackButton();
    document.getElementById('app-name').focus();
}

function getProjectUiText(key, fallback, params) {
    var activeLang = (typeof lang !== 'undefined' && lang)
        ? lang
        : (window.currentLang || 'en');
    if (typeof window.t === 'function') {
        var translated = window.t(key, params || {}, activeLang);
        if (translated && translated !== key) return translated;
    }
    return fallback;
}

function privateChooserPriceTag() {
    var usd = 20;
    try {
        if (window.GuaranteedStars && typeof window.GuaranteedStars.prices === 'function') {
            usd = Number(window.GuaranteedStars.prices().usd) || 20;
        } else if (window.App && Number(window.App.privateTestPriceUsd) > 0) {
            usd = Number(window.App.privateTestPriceUsd);
        }
    } catch (_) { /* Keep the $20 product default. */ }
    return '$' + usd;
}

function refreshAddProjectChooserTexts(overlay) {
    if (!overlay) return;
    var closeBtn = overlay.querySelector('.add-project-chooser-close');
    if (closeBtn) {
        closeBtn.setAttribute('aria-label', getProjectUiText('addProjectChooserClose', 'Close'));
    }
    var titleEl = overlay.querySelector('.add-project-chooser-title');
    if (titleEl) {
        titleEl.textContent = getProjectUiText('addProjectChooserTitle', 'Testing format');
    }

    var sec1Header = overlay.querySelector('.add-project-chooser-section--closed .add-project-chooser-section-title');
    if (sec1Header) {
        sec1Header.textContent = getProjectUiText('lfLaunchClosed', 'ЗАКРЫТОЕ ТЕСТИРОВАНИЕ (14 ДНЕЙ)');
    }

    var sec2Header = overlay.querySelector('.add-project-chooser-section--growth .add-project-chooser-section-title');
    if (sec2Header) {
        sec2Header.textContent = getProjectUiText('section_growth', 'РАЗВИТИЕ И МАСШТАБИРОВАНИЕ');
    }

    var mutual = overlay.querySelector('.add-project-chooser-option--mutual');
    if (mutual) {
        var mutualTitle = mutual.querySelector('.add-project-chooser-option-title');
        var mutualTag = mutual.querySelector('.add-project-chooser-option-tag');
        var mutualDesc = mutual.querySelector('.add-project-chooser-option-desc');
        if (mutualTitle) mutualTitle.textContent = getProjectUiText('addProjectChooserMutualTitle', 'Mutual exchange');
        if (mutualTag) mutualTag.textContent = getProjectUiText('addProjectChooserMutualTag', 'Free');
        if (mutualDesc) mutualDesc.textContent = getProjectUiText('lfLaunchMutual', 'Test other apps and get tests in return.');
    }

    var privateOpt = overlay.querySelector('.add-project-chooser-option--private');
    if (privateOpt) {
        var privateTitle = privateOpt.querySelector('.add-project-chooser-option-title');
        var privateTag = privateOpt.querySelector('.add-project-chooser-option-tag');
        var privateDesc = privateOpt.querySelector('.add-project-chooser-option-desc');
        if (privateTitle) privateTitle.textContent = getProjectUiText('addProjectChooserPrivateTitle', 'Private Testing');
        if (privateTag) {
            privateTag.removeAttribute('data-i18n');
            privateTag.textContent = privateChooserPriceTag();
        }
        if (privateDesc) privateDesc.textContent = getProjectUiText('lfLaunchPrivate', '12+ devices for 14 days without your involvement. Result guarantee.');
    }

    var boostOpt = overlay.querySelector('.add-project-chooser-option--boost');
    if (boostOpt) {
        var boostTitle = boostOpt.querySelector('.add-project-chooser-option-title');
        var boostBadge = boostOpt.querySelector('.add-project-chooser-option-tag');
        var boostDesc = boostOpt.querySelector('.add-project-chooser-option-desc');
        if (boostTitle) boostTitle.textContent = getProjectUiText('promo_card_title', 'Продвижение в Google Play');
        if (boostBadge) boostBadge.hidden = true;
        if (boostDesc) {
            boostDesc.removeAttribute('data-i18n');
            var growthLead = document.createElement('span');
            growthLead.className = 'lf-launch-kicker';
            growthLead.textContent = getProjectUiText('lfLaunchGrowthLead', 'LIVE · Published app.');
            var growthCopy = document.createElement('span');
            growthCopy.className = 'lf-launch-copy';
            growthCopy.textContent = getProjectUiText('lfLaunchGrowth', 'Reach more users, develop search visibility, analyze performance and use community features.');
            boostDesc.replaceChildren(growthLead, growthCopy);
        }
    }
}

function ensureAddProjectChooser() {
    var overlay = document.getElementById('add-project-chooser-overlay');
    if (overlay && overlay.getAttribute('data-chooser') === 'v6') {
        refreshAddProjectChooserTexts(overlay);
        return overlay;
    }
    if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);

    var mutualIcon = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h15l-4-4m4 4-4 4M20 16H5l4-4m-4 4 4 4"/></svg>';
    var privateIcon = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 8 3v6c0 5-4 8-8 10-4-2-8-5-8-10V6zM8 12l3 3 5-6"/></svg>';
    var trendingIcon = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v18h18M6 16l5-5 4 3 6-8"/></svg>';
    var chevron =
        '<svg class="add-project-chooser-option-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            '<polyline points="9 18 15 12 9 6"></polyline>' +
        '</svg>';

    function optionHtml(variant, icon, titleKey, tagKey, descKey, skipTagI18n) {
        return '<button type="button" class="add-project-chooser-option add-project-chooser-option--' + variant + '">' +
            '<span class="add-project-chooser-option-icon">' + icon + '</span>' +
            '<span class="add-project-chooser-option-body">' +
                '<span class="add-project-chooser-option-head">' +
                    '<span class="add-project-chooser-option-title" data-i18n="' + titleKey + '"></span>' +
                    '<span class="add-project-chooser-option-tag"' + (skipTagI18n ? '' : ' data-i18n="' + tagKey + '"') + '></span>' +
                '</span>' +
                '<span class="add-project-chooser-option-desc" data-i18n="' + descKey + '"></span>' +
            '</span>' +
            chevron +
        '</button>';
    }

    var div = document.createElement('div');
    div.innerHTML =
        '<div id="add-project-chooser-overlay" class="add-project-chooser-overlay" style="display:none;" data-chooser="v6" role="dialog" aria-modal="true">' +
            '<div class="add-project-chooser-card">' +
                '<button type="button" class="add-project-chooser-close" data-i18n-aria-label="addProjectChooserClose" aria-label=""><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14 5-7 7 7 7M7 12h13"/></svg></button>' +
                '<h3 class="add-project-chooser-title" data-i18n="addProjectChooserTitle"></h3>' +
                '<p class="lf-launch-subtitle" data-i18n="lfLaunchHint">' + getProjectUiText('lfLaunchHint', 'Choose the current stage of your app') + '</p>' +
                '<div class="add-project-chooser-content">' +
                    '<div class="add-project-chooser-section add-project-chooser-section--closed">' +
                        '<div class="add-project-chooser-section-title" data-i18n="lfLaunchClosed">ЗАКРЫТОЕ ТЕСТИРОВАНИЕ (14 ДНЕЙ)</div>' +
                        '<div class="add-project-chooser-options">' +
                            optionHtml(
                                'mutual', mutualIcon,
                                'addProjectChooserMutualTitle',
                                'addProjectChooserMutualTag',
                                'lfLaunchMutual'
                            ) +
                            optionHtml(
                                'private', privateIcon,
                                'addProjectChooserPrivateTitle',
                                'addProjectChooserPrivateTag',
                                'lfLaunchPrivate',
                                true
                            ) +
                        '</div>' +
                    '</div>' +
                    '<div class="add-project-chooser-section add-project-chooser-section--growth">' +
                        '<div class="add-project-chooser-section-title" data-i18n="section_growth">РАЗВИТИЕ И МАСШТАБИРОВАНИЕ</div>' +
                        '<div class="add-project-chooser-options">' +
                            optionHtml(
                                'boost', trendingIcon,
                                'promo_card_title',
                                'promo_card_badge',
                                'lfLaunchGrowth'
                            ) +
                        '</div>' +
                    '</div>' +
                '</div>' +
            '</div>' +
        '</div>';
    document.body.appendChild(div.firstElementChild);
    overlay = document.getElementById('add-project-chooser-overlay');
    if (!overlay) return null;

    refreshAddProjectChooserTexts(overlay);
    if (!window._lfChooserLangHooked && typeof window.updateTranslations === 'function') {
        window._lfChooserLangHooked = true;
        var previousUpdateTranslations = window.updateTranslations;
        window.updateTranslations = function () {
            var result = previousUpdateTranslations.apply(this, arguments);
            var openChooser = document.getElementById('add-project-chooser-overlay');
            if (openChooser) refreshAddProjectChooserTexts(openChooser);
            return result;
        };
    }
    if (!window._privateChooserPriceListenerBound) {
        window._privateChooserPriceListenerBound = true;
        window.addEventListener('private-test-price-updated', function () {
            var open = document.getElementById('add-project-chooser-overlay');
            if (open) refreshAddProjectChooserTexts(open);
        });
    }

    overlay.addEventListener('click', function (event) {
        if (event.target === overlay) closeAddProjectChooser();
    });
    overlay.querySelector('.add-project-chooser-close').addEventListener('click', closeAddProjectChooser);
    overlay.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') {
            event.preventDefault();
            closeAddProjectChooser();
        } else if (event.key === 'Tab') {
            var controls = overlay.querySelectorAll('button:not(:disabled)');
            var first = controls[0], last = controls[controls.length - 1];
            if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
            else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        }
    });
    overlay.querySelector('.add-project-chooser-option--mutual').addEventListener('click', function () {
        closeAddProjectChooser(function () { openModal(); });
    });
    overlay.querySelector('.add-project-chooser-option--private').addEventListener('click', function () {
        closeAddProjectChooser(function () {
            if (typeof window.showGuaranteedTestOfferModal === 'function') {
                window.showGuaranteedTestOfferModal();
            }
        });
    });
    var boostBtn = overlay.querySelector('.add-project-chooser-option--boost');
    if (boostBtn) {
        boostBtn.addEventListener('click', function () {
            if (typeof tg !== 'undefined' && tg && tg.HapticFeedback) {
                tg.HapticFeedback.impactOccurred('light');
            }
            closeAddProjectChooser(function(){if(window.LiveProjectAdd)LiveProjectAdd.open();});
        });
    }
    return overlay;
}

function openAddProjectChooser() {
    var overlay = ensureAddProjectChooser();
    if (!overlay) return;
    refreshAddProjectChooserTexts(overlay);
    overlay._lfTrigger = document.activeElement;
    overlay.style.display = 'flex';
    overlay.classList.remove('is-closing');
    requestAnimationFrame(function () {
        overlay.classList.add('is-open');
        overlay.querySelector('.add-project-chooser-close').focus({preventScroll:true});
    });
}
window.openAddProjectChooser = openAddProjectChooser;

function closeAddProjectChooser(afterClose) {
    var overlay = document.getElementById('add-project-chooser-overlay');
    if (!overlay || overlay.style.display === 'none') {
        if (typeof afterClose === 'function') afterClose();
        return;
    }
    overlay.classList.remove('is-open');
    overlay.classList.add('is-closing');
    setTimeout(function () {
        if (!overlay.classList.contains('is-closing')) return;
        overlay.style.display = 'none';
        overlay.classList.remove('is-closing');
        if (typeof afterClose === 'function') afterClose();
        else if (overlay._lfTrigger?.isConnected) overlay._lfTrigger.focus({preventScroll:true});
    }, 180);
}
window.closeAddProjectChooser = closeAddProjectChooser;

function closeModal(event) {
    if (event && event.target !== document.getElementById('add-modal')) return;
    closeIconPickerSheet();
    document.getElementById('add-modal').classList.remove('active');
    document.body.classList.remove('wizard-open');
    if (typeof syncTelegramBackButton === 'function') syncTelegramBackButton();

    setTimeout(() => {
        document.getElementById('app-name').value = '';
        document.getElementById('app-package').value = '';
        document.getElementById('app-group').value = '';
        document.getElementById('app-icon').value = '';
        document.getElementById('app-instructions').value = '';
        document.getElementById('package-error').innerHTML = '';
        document.getElementById('package-error').style.display = 'none';
        if (typeof _clearPackageConflictState === 'function') _clearPackageConflictState();
        if (typeof closePackageConflictModal === 'function') {
            var conflictModal = document.getElementById('package-conflict-modal');
            if (conflictModal) conflictModal.classList.remove('active');
        }
        window.addWizardState.focusStep = 1;
        window.addWizardState.unlockedStep = 1;
        _revokeAppIconBlobUrl();
        resetAddFlow();
        switchGroupTab('standard');
        resetProjectForms();
        syncAppIconPickerUi();
        onAddAppNameInput();
        _syncAddEmailTestersBoxVisibility();
        evaluateAddStages();
    }, 300);
}

function resetAddFlow() {
    _clearAddSetupChecklistTimer();
    _revokeAppIconBlobUrl();
    window.addProjectFlow = {
        emailCopied: false,
        isEmailCopied: false,
        isConsoleOpened: false,
        isChecklistRevealed: false,
        setupFocusStage: 'copy',
        emailMode: false,
        namePromptShown: false
    };

    const nameHint = document.getElementById('app-name-hint');
    if (nameHint) { nameHint.style.display = 'none'; nameHint.textContent = ''; }
    const helpAccordion = document.getElementById('play-link-help-accordion');
    const helpBtn = document.getElementById('play-link-help-btn');
    if (helpAccordion) helpAccordion.style.display = 'none';
    if (helpBtn) { helpBtn.setAttribute('aria-expanded', 'false'); helpBtn.classList.remove('is-open'); }
    const validIcon = document.getElementById('tester-email-valid-icon');
    if (validIcon) validIcon.classList.remove('is-valid');
    const testerEmailInput = document.getElementById('app-tester-email');
    if (testerEmailInput) testerEmailInput.classList.remove('input-valid');

    if (window.PaidAppSetup) PaidAppSetup.resetAdd();
    ['check-email', 'check-countries', 'check-review'].forEach((id) => {
        const box = document.getElementById(id);
        if (box) {
            box.checked = false;
            box.disabled = true;
        }
    });
    const checklist = document.getElementById('setup-checklist');
    if (checklist) checklist.classList.remove('unlocked');

    const accordion = document.getElementById('setup-accordion');
    if (accordion) accordion.classList.remove('open');

    const acceptsBox = document.getElementById('app-accepts-email-testers');
    if (acceptsBox) acceptsBox.checked = false;
    const emailBox = document.getElementById('add-email-testers-box');
    if (emailBox) emailBox.classList.remove('is-expanded');
    const testerEmail = document.getElementById('app-tester-email');
    if (testerEmail) testerEmail.value = '';

    _clearAddFieldErrors();
    syncStandardGroupUiState();
    if (typeof setMinAndroidVersion === 'function') setMinAndroidVersion('add', 0);
}

function switchGroupTab(tab) {
    const stdBtn = document.getElementById('seg-standard');
    const custBtn = document.getElementById('seg-custom');
    const emailBtn = document.getElementById('seg-email');

    if (tab === 'email') {
        openEmailTestingModal();
        return;
    }

    if (window.addProjectFlow) window.addProjectFlow.emailMode = false;
    if (stdBtn) stdBtn.classList.toggle('active', tab === 'standard');
    if (custBtn) custBtn.classList.toggle('active', tab === 'custom');
    if (emailBtn) emailBtn.classList.remove('active');
    renderGroupSection();
    evaluateAddStages();
}

function renderGroupSection() {
    const emailMode = !!(window.addProjectFlow && window.addProjectFlow.emailMode);
    const isStandard = document.getElementById('seg-standard') && document.getElementById('seg-standard').classList.contains('active');
    const isCustom = document.getElementById('seg-custom') && document.getElementById('seg-custom').classList.contains('active');
    const segControl = document.getElementById('group-seg-control');
    const stdBlock = document.getElementById('group-standard-block');
    const custBlock = document.getElementById('group-custom-block');
    const emailBlock = document.getElementById('group-email-block');
    const banner = document.getElementById('email-mode-banner');
    const toggleBtn = document.getElementById('use-email-testing-btn');
    const stdBtn = document.getElementById('seg-standard');
    const custBtn = document.getElementById('seg-custom');
    const emailBtn = document.getElementById('seg-email');

    if (toggleBtn) toggleBtn.style.display = 'none';

    if (emailMode) {
        if (segControl) segControl.style.display = '';
        if (stdBtn) stdBtn.classList.remove('active');
        if (custBtn) custBtn.classList.remove('active');
        if (emailBtn) emailBtn.classList.add('active');
        if (stdBlock) stdBlock.style.display = 'none';
        if (custBlock) custBlock.style.display = 'none';
        if (emailBlock) emailBlock.style.display = '';
        if (banner) banner.style.display = 'none';
        return;
    }

    if (segControl) segControl.style.display = '';
    if (emailBtn) emailBtn.classList.remove('active');
    if (banner) banner.style.display = 'none';
    if (emailBlock) emailBlock.style.display = 'none';
    if (stdBlock) stdBlock.style.display = isStandard ? '' : 'none';
    if (custBlock) custBlock.style.display = isCustom ? '' : 'none';
    syncStandardGroupUiState();
}

function isAddPlayLinkValid() {
    const value = (document.getElementById('app-package').value || '').trim();
    return value.includes('play.google.com/store/apps/details?id=');
}

function isAddChecklistComplete() {
    const ready = ['check-email', 'check-countries', 'check-review'].every((id) => {
        const box = document.getElementById(id);
        return box && box.checked;
    });
    return ready && (!window.PaidAppSetup || PaidAppSetup.licenseReady('add'));
}

function isAddStage2Complete() {
    const isStandard = document.getElementById('seg-standard').classList.contains('active');
    const licenseReady = !window.PaidAppSetup || PaidAppSetup.licenseReady('add');
    if (isStandard) {
        const isEmailCopied = !!(window.addProjectFlow && window.addProjectFlow.isEmailCopied);
        if (!isEmailCopied) return false;
        return isAddChecklistComplete();
    }
    if (window.addProjectFlow && window.addProjectFlow.emailMode) return licenseReady;
    return licenseReady && isValidGoogleGroupUrl((document.getElementById('app-group').value || '').trim());
}

function isAddStage3Valid() {
    const acceptsBox = document.getElementById('app-accepts-email-testers');
    if (acceptsBox && acceptsBox.checked) {
        return isValidEmail((document.getElementById('app-tester-email').value || '').trim());
    }
    return true;
}

function onAddPlayLinkInput() {
    _updateAddPlayLinkValidationUi();
    if (window.addWizardState && window.addWizardState.unlockedStep > 1) {
        window.addWizardState.unlockedStep = 1;
        window.addWizardState.focusStep = 1;
    }
    evaluateAddStages();
}

function onAddChecklistChange() {
    _clearAddFieldErrors();
    if (window.addProjectFlow && isAddChecklistComplete()) {
        window.addProjectFlow.setupFocusStage = 'done';
    }
    syncStandardGroupUiState();
    evaluateAddStages();
}

function onAcceptsEmailTestersChange() {
    const acceptsBox = document.getElementById('app-accepts-email-testers');
    const emailBox = document.getElementById('add-email-testers-box');
    if (emailBox) {
        emailBox.classList.toggle('is-expanded', !!(acceptsBox && acceptsBox.checked));
    }
    if (acceptsBox && acceptsBox.checked) {
        const testerEmail = document.getElementById('app-tester-email');
        if (testerEmail && !testerEmail.value) {
            const prefill = (typeof getCurrentUserEmail === 'function' ? getCurrentUserEmail() : '') || (window.App && window.App.userEmail) || '';
            if (prefill) testerEmail.value = prefill;
        }
    }
    _updateTesterEmailValidIcon();
    evaluateAddStages();
}

function _updateTesterEmailValidIcon() {
    const input = document.getElementById('app-tester-email');
    const icon = document.getElementById('tester-email-valid-icon');
    if (!input || !icon) return;
    if (typeof sanitizeSingleEmailInputValue === 'function') {
        input.value = sanitizeSingleEmailInputValue(input.value);
    }
    const value = (input.value || '').trim();
    const valid = !!value && (typeof isValidEmail === 'function') && isValidEmail(value);
    icon.classList.toggle('is-valid', valid);
    input.classList.toggle('input-valid', valid);
}

function onTesterEmailInput() {
    _updateTesterEmailValidIcon();
    evaluateAddStages();
}

function evaluateAddStages() {
    const stage2 = document.getElementById('add-stage-2');
    const stage3 = document.getElementById('add-stage-3');
    if (!stage2 || !stage3) return;

    const unlocked = _getWizardUnlockedStep();
    stage2.classList.toggle('active', unlocked >= 2);
    stage3.classList.toggle('active', unlocked >= 3);

    stage2.classList.toggle('wizard-section--locked', unlocked < 2);
    stage3.classList.toggle('wizard-section--locked', unlocked < 3);

    if (window.PaidAppSetup) PaidAppSetup.sync('add');
    syncAppIconPickerUi();
    _syncAddEmailTestersBoxVisibility();
    updateWizardProgress();
    updateAddSaveButtonState();
}

function updateAddSaveButtonState() {
    const saveBtn = document.getElementById('t-save');
    const continue1 = document.getElementById('add-continue-1');
    const continue2 = document.getElementById('add-continue-2');
    const unlocked = _getWizardUnlockedStep();
    const ready = unlocked >= 3 && isAddPlayLinkValid() && isAddStage2Complete() && isAddStage3Valid();

    if (saveBtn) saveBtn.classList.toggle('is-locked', !ready);
    if (continue1) continue1.classList.toggle('is-locked', !isAddPlayLinkValid());
    if (continue2) continue2.classList.toggle('is-locked', !isAddStage2Complete());
}

function toggleSetupAccordion() {
    const accordion = document.getElementById('setup-accordion');
    if (!accordion) return;
    const willOpen = !accordion.classList.contains('open');
    accordion.classList.toggle('open', willOpen);
    const head = accordion.querySelector('.setup-accordion-head');
    if (head) {
        head.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    }
    if (willOpen && window.addProjectFlow) {
        window.addProjectFlow.setupFocusStage = 'console';
        syncStandardGroupUiState();
    }
}

function toggleEditSetupAccordion() {
    const accordion = document.getElementById('edit-setup-accordion');
    if (!accordion) return;
    const willOpen = !accordion.classList.contains('open');
    accordion.classList.toggle('open', willOpen);
    const head = accordion.querySelector('.setup-accordion-head');
    if (head) {
        head.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    }
    if (willOpen && window.editAccessFlow) {
        window.editAccessFlow.setupFocusStage = 'console';
        syncEditStandardGroupUiState();
        updateEditSaveButtonState();
    }
}

var _imageZoomState = { scale: 1, tx: 0, ty: 0, startDist: 0, startScale: 1, lastX: 0, lastY: 0, panning: false, pointers: {} };

function _applyImageZoomTransform() {
    const img = document.getElementById('image-zoom-img');
    if (!img) return;
    const s = _imageZoomState;
    s.scale = Math.max(1, Math.min(s.scale, 6));
    if (s.scale <= 1) { s.tx = 0; s.ty = 0; }
    img.style.transform = 'translate3d(' + s.tx + 'px,' + s.ty + 'px,0) scale(' + s.scale + ')';
    img.style.cursor = s.scale > 1 ? 'grab' : 'zoom-in';
}

function _resetImageZoom() {
    _imageZoomState = { scale: 1, tx: 0, ty: 0, startDist: 0, startScale: 1, lastX: 0, lastY: 0, panning: false, pointers: {} };
    _applyImageZoomTransform();
}

function openImageZoom(src, alt) {
    const modal = document.getElementById('image-zoom-modal');
    const img = document.getElementById('image-zoom-img');
    if (!modal || !img) return;
    img.src = String(src || '');
    img.alt = String(alt || '');
    modal.classList.add('active');
    _resetImageZoom();
    if (!img._zoomBound) {
        img._zoomBound = true;
        const s = _imageZoomState;
        const dist = function (a, b) { return Math.hypot(a.x - b.x, a.y - b.y); };
        img.addEventListener('pointerdown', function (e) {
            e.preventDefault();
            img.setPointerCapture && img.setPointerCapture(e.pointerId);
            s.pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
            const ids = Object.keys(s.pointers);
            if (ids.length === 2) {
                s.startDist = dist(s.pointers[ids[0]], s.pointers[ids[1]]);
                s.startScale = s.scale;
            } else if (ids.length === 1) {
                s.panning = s.scale > 1;
                s.lastX = e.clientX; s.lastY = e.clientY;
            }
        });
        img.addEventListener('pointermove', function (e) {
            if (!s.pointers[e.pointerId]) return;
            s.pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
            const ids = Object.keys(s.pointers);
            if (ids.length === 2) {
                const d = dist(s.pointers[ids[0]], s.pointers[ids[1]]);
                if (s.startDist > 0) { s.scale = s.startScale * (d / s.startDist); _applyImageZoomTransform(); }
            } else if (ids.length === 1 && s.panning) {
                s.tx += e.clientX - s.lastX;
                s.ty += e.clientY - s.lastY;
                s.lastX = e.clientX; s.lastY = e.clientY;
                _applyImageZoomTransform();
            }
        });
        const onUp = function (e) {
            delete s.pointers[e.pointerId];
            if (Object.keys(s.pointers).length < 2) s.startDist = 0;
            if (Object.keys(s.pointers).length === 0) s.panning = false;
        };
        img.addEventListener('pointerup', onUp);
        img.addEventListener('pointercancel', onUp);
        img.addEventListener('dblclick', function (e) {
            e.preventDefault();
            s.scale = s.scale > 1 ? 1 : 2.5;
            _applyImageZoomTransform();
        });
        img.addEventListener('wheel', function (e) {
            e.preventDefault();
            s.scale += e.deltaY < 0 ? 0.3 : -0.3;
            _applyImageZoomTransform();
        }, { passive: false });
    }
    if (tg && tg.HapticFeedback) tg.HapticFeedback.impactOccurred('light');
}

function closeImageZoom(event) {
    if (event && event.target !== event.currentTarget) return;
    const modal = document.getElementById('image-zoom-modal');
    const img = document.getElementById('image-zoom-img');
    _resetImageZoom();
    if (img) {
        img.style.transform = '';
        img.src = '';
        img.alt = '';
    }
    if (modal) modal.classList.remove('active');
}

function openEmailTestingModal(target) {
    window._emailModeTarget = target || 'add';
    document.getElementById('email-testing-modal').classList.add('active');
}

function closeEmailTestingModal(event) {
    if (event && event.target !== document.getElementById('email-testing-modal')) return;
    document.getElementById('email-testing-modal').classList.remove('active');
}

function confirmEmailTesting() {
    document.getElementById('email-testing-modal').classList.remove('active');
    if (window._emailModeTarget === 'edit') {
        setEditAccessTab('email_list');
    } else {
        if (window.addProjectFlow) window.addProjectFlow.emailMode = true;
        const stdBtn = document.getElementById('seg-standard');
        const custBtn = document.getElementById('seg-custom');
        const emailBtn = document.getElementById('seg-email');
        if (stdBtn) stdBtn.classList.remove('active');
        if (custBtn) custBtn.classList.remove('active');
        if (emailBtn) emailBtn.classList.add('active');
        renderGroupSection();
        evaluateAddStages();
    }
}

function exitEmailTestingMode() {
    if (window.addProjectFlow) window.addProjectFlow.emailMode = false;
    switchGroupTab('standard');
}

function onEditAcceptsEmailTestersChange() {
    const acceptsBox = document.getElementById('edit-app-accepts-email-testers');
    const emailBox = document.getElementById('edit-add-email-testers-box');
    if (emailBox) {
        emailBox.classList.toggle('is-expanded', !!(acceptsBox && acceptsBox.checked));
    }
    if (acceptsBox && acceptsBox.checked) {
        const testerEmail = document.getElementById('edit-app-tester-email');
        if (testerEmail && !testerEmail.value) {
            const prefill = (typeof getCurrentUserEmail === 'function' ? getCurrentUserEmail() : '') || (window.App && window.App.userEmail) || '';
            if (prefill) testerEmail.value = prefill;
        }
    }
    _updateEditTesterEmailValidIcon();
}

function _updateEditTesterEmailValidIcon() {
    const input = document.getElementById('edit-app-tester-email');
    const icon = document.getElementById('edit-tester-email-valid-icon');
    if (!input || !icon) return;
    if (typeof sanitizeSingleEmailInputValue === 'function') {
        input.value = sanitizeSingleEmailInputValue(input.value);
    }
    const value = (input.value || '').trim();
    const isValid = isValidEmail(value);
    icon.classList.toggle('is-visible', isValid);
}

function onEditTesterEmailInput() {
    _updateEditTesterEmailValidIcon();
}

function _clearAddFieldErrors() {
    document.querySelectorAll('#add-modal .field-error').forEach((el) => el.classList.remove('field-error'));
}

function _markAddFieldError(el) {
    if (!el) return;
    el.classList.add('field-error');
    if (typeof el.focus === 'function') {
        try { el.focus(); } catch (e) { /* noop */ }
    }
}

function _markChecklistErrors() {
    [
        ['check-email', 'checklist-item-email'],
        ['check-countries', 'checklist-item-countries'],
        ['check-review', 'checklist-item-review'],
    ].forEach(([boxId, itemId]) => {
        const box = document.getElementById(boxId);
        const item = document.getElementById(itemId);
        if (item && box && !box.checked) {
            item.classList.add('field-error');
        }
    });
}

function closeEmailWarningModal(event) {
    if (event && event.target !== document.getElementById('email-warning-modal')) return;
    document.getElementById('email-warning-modal').classList.remove('active');
    pendingProjectData = null;
}

function showReadonlyAlert() {
    if (tg.showAlert) tg.showAlert(t.readonlyFieldAlert);
    else alert(t.readonlyFieldAlert);
}

var _editModalSnapshot = null;
var _editSaveAndCloseRequested = false;
var _editModalRestartMode = false;
var _editModalRetestContext = null;

function isEditModalRestartMode() {
    return !!_editModalRestartMode;
}

function getEditModalRetestContext() {
    return _editModalRetestContext;
}

function _mapArchivedProjectForEdit(archived) {
    if (!archived) return null;
    return {
        id: Number(archived.app_id || archived.id || 0),
        name: archived.name || '',
        package: archived.package_name || archived.package || '',
        instructions: archived.instructions || '',
        icon_url: archived.icon_url || '',
        google_group_url: archived.google_group_url || '',
        mode: archived.mode || 'mutual',
        target_lang: archived.target_lang || 'ALL',
        limit_mutual: archived.limit_mutual ?? 12,
        limit_bounty: archived.limit_bounty ?? 12,
        bounty_per_tester: archived.bounty_per_tester ?? 100,
        request_reviews: archived.request_reviews !== false,
        test_mode: archived.test_mode || 'google_group',
        accepts_email_testers: !!archived.accepts_email_testers,
        min_android_version: archived.min_android_version || 0,
        is_setup_completed: true,
    };
}

function _applyEditModalRestartChrome(isRestart) {
    var titleEl = document.getElementById('t-editProjectTitle');
    var hintEl = document.getElementById('t-editModeHint');
    var saveBtn = document.getElementById('t-editSave');
    var transferBtn = document.querySelector('#edit-project-modal .transfer-trigger-btn');
    var createdAtEl = document.getElementById('edit-created-at');

    if (titleEl) {
        titleEl.textContent = isRestart
            ? window.t('archiveRestartSettingsTitle', {}, lang)
            : window.t('editProjectTitle', {}, lang);
    }
    if (hintEl) {
        hintEl.textContent = isRestart
            ? window.t('archiveRestartModeHint', {}, lang)
            : window.t('editModeHint', {}, lang);
    }
    if (saveBtn) {
        saveBtn.textContent = isRestart
            ? window.t('archiveRestartConfirmBtn', {}, lang)
            : window.t('save', {}, lang);
    }
    if (transferBtn) {
        transferBtn.style.display = isRestart ? 'none' : '';
    }
    if (createdAtEl && isRestart) {
        createdAtEl.textContent = window.t('archiveRestartSettingsIntro', {}, lang);
        createdAtEl.style.opacity = '1';
    }
    if (_editModalRetestContext) {
        if (titleEl) titleEl.textContent = window.t('moderationRetestSettingsTitle', {}, lang);
        if (hintEl) hintEl.textContent = window.t('archiveRestartModeHint', {}, lang);
        if (saveBtn) saveBtn.textContent = window.t('moderationRetestSettingsContinue', {}, lang);
        if (transferBtn) transferBtn.style.display = 'none';
        if (createdAtEl) createdAtEl.textContent = window.t('moderationRetestSettingsIntro', {}, lang);
    }
}

function openRestartArchivedModal(appId) {
    var archived = (archivedProjects || []).find(function(item) {
        return Number(item.app_id) === Number(appId);
    });
    if (!archived) {
        showToast(window.t('app_not_found', {}, lang));
        return;
    }
    if (archived.is_blocked || archived.blocked_at || archived.archive_reason === 'policy_blocked') {
        showToast(window.t('blockedAppActionForbidden', {}, lang));
        return;
    }
    var project = _mapArchivedProjectForEdit(archived);
    if (!project || !project.id) return;
    openEditModal(project.id, { restartMode: true, project: project });
}

function _captureEditModalSnapshot() {
    return {
        name: (document.getElementById('edit-name') || {}).value || '',
        description: (document.getElementById('edit-description') || {}).value || '',
        icon: (document.getElementById('edit-icon') || {}).value || '',
        group: (document.getElementById('edit-group') || {}).value || '',
        mode: (document.getElementById('edit-mode') || {}).value || 'mutual',
        targetLang: (document.getElementById('edit-target-lang') || {}).value || 'ALL',
        limitMutual: String((document.getElementById('edit-limit-mutual') || {}).value || ''),
        limitBounty: String((document.getElementById('edit-limit-bounty') || {}).value || ''),
        bountyPerTester: String((document.getElementById('edit-bounty-per-tester') || {}).value || ''),
        requestReviews: !!(document.getElementById('edit-request-reviews') && document.getElementById('edit-request-reviews').checked),
        minAndroidVersion: String((document.getElementById('edit-min-android-version') || {}).value || '0'),
        acceptsEmailTesters: !!(document.getElementById('edit-app-accepts-email-testers') && document.getElementById('edit-app-accepts-email-testers').checked),
        testerEmail: String((document.getElementById('edit-app-tester-email') || {}).value || ''),
        emailMode: !!(window.editProjectFlow && window.editProjectFlow.emailMode),
        accessSetup: (window.AccessSetupManager && typeof window.AccessSetupManager.serializeEdit === 'function')
            ? window.AccessSetupManager.serializeEdit()
            : {}
    };
}

function _isEditModalDirty() {
    if (!_editModalSnapshot) return false;
    return JSON.stringify(_captureEditModalSnapshot()) !== JSON.stringify(_editModalSnapshot);
}

function markEditModalSavedState() {
    _editModalSnapshot = _captureEditModalSnapshot();
}

function _openEditUnsavedModal() {
    var overlay = document.getElementById('edit-unsaved-modal');
    if (!overlay) return;
    overlay.classList.add('active');
    if (tg.HapticFeedback) tg.HapticFeedback.impactOccurred('light');
}

function closeEditUnsavedModal(event) {
    var overlay = document.getElementById('edit-unsaved-modal');
    if (!overlay) return;
    if (event && event.target && event.target !== overlay) return;
    overlay.classList.remove('active');
}

function requestEditSaveAndClose() {
    _editSaveAndCloseRequested = true;
    closeEditUnsavedModal();
    if (typeof saveProjectEdit === 'function') {
        saveProjectEdit();
    }
}

function consumeEditSaveAndCloseRequest() {
    var requested = !!_editSaveAndCloseRequested;
    _editSaveAndCloseRequested = false;
    return requested;
}

function discardEditAndClose() {
    closeEditUnsavedModal();
    closeEditModal(null, { force: true });
}

function openEditModal(projectId, options) {
    options = options || {};
    const project = options.project || myProjects.find((item) => item.id === projectId);
    if (!project) return;
    _editModalRestartMode = !!options.restartMode;
    _editModalRetestContext = options.retestContext || null;
    projectToEdit = projectId;
    document.getElementById('edit-name').value = project.name || '';
    document.getElementById('edit-description').value = project.instructions || '';
    if (window.PaidAppSetup) PaidAppSetup.fill('edit', project);
    document.getElementById('edit-icon').value = project.icon_url || '';
    document.getElementById('edit-package').value = project.package || '';
    if (window.AccessSetupManager && typeof window.AccessSetupManager.initEdit === 'function') {
        window.AccessSetupManager.initEdit(project);
    }
    document.getElementById('edit-limit-mutual').value = String(project.limit_mutual ?? 12);
    document.getElementById('edit-limit-bounty').value = String(project.limit_bounty ?? 12);
    document.getElementById('edit-bounty-per-tester').value = String(project.bounty_per_tester ?? 100);
    document.getElementById('edit-request-reviews').checked = project.request_reviews !== false;
    setMinAndroidVersion('edit', project.min_android_version || 0);

    _syncEditEmailTestersBoxVisibility();
    onEditAcceptsEmailTestersChange();

    syncEditAppIconPreview();
    updateEditNameCounter();
    setProjectMode('edit', project.mode || 'mutual');
    setProjectTargetLang('edit', project.target_lang || 'ALL');
    renderEditAccessSetup();
    updateProjectPricing('edit');
    if (!_editModalRestartMode) {
        renderEditCreatedAtMeta();
    }
    _applyEditModalRestartChrome(_editModalRestartMode);
    _editSaveAndCloseRequested = false;
    markEditModalSavedState();
    document.getElementById('edit-project-modal').classList.add('active');

    if (options && options.focusSetup) {
        setTimeout(function() {
            var groupLabel = document.getElementById('t-editGroup');
            var viewCard = document.getElementById('edit-access-view-card');
            if (groupLabel) groupLabel.scrollIntoView({ behavior: 'smooth', block: 'center' });
            if (viewCard) {
                viewCard.classList.add('highlight-pulse');
                setTimeout(function() {
                    viewCard.classList.remove('highlight-pulse');
                }, 4000);
            }
        }, 300);
    }
    if (options && options.focusPaid) {
        setTimeout(function() {
            var paidBlock = document.getElementById('edit-paid-app-type');
            if (!paidBlock) return;
            paidBlock.scrollIntoView({ behavior: 'smooth', block: 'center' });
            paidBlock.classList.add('highlight-pulse');
            setTimeout(function() {
                paidBlock.classList.remove('highlight-pulse');
            }, 4000);
        }, 300);
    }
    if (options && options.focusRecruitment) {
        setTimeout(function() {
            var recruitCard = document.getElementById('edit-recruitment-card');
            if (!recruitCard) return;
            recruitCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
            recruitCard.classList.add('highlight-pulse');
            setTimeout(function() {
                recruitCard.classList.remove('highlight-pulse');
            }, 4000);
        }, 300);
    }
    if (options && options.focusInstructions) {
        setTimeout(function() {
            var input = document.getElementById('edit-description');
            var section = input && input.closest ? input.closest('.form-group') : null;
            if (section) {
                section.scrollIntoView({ behavior: 'smooth', block: 'center' });
                section.classList.add('highlight-pulse');
                setTimeout(function() {
                    section.classList.remove('highlight-pulse');
                }, 4000);
            }
            if (input) input.focus({ preventScroll: true });
        }, 300);
    }
}

function renderEditGroupSection() {
    renderEditAccessSetup();
}

function exitEditEmailTestingMode() {
    if (window.editAccessFlow) {
        window.editAccessFlow.mode = 'standard_group';
        window.editAccessFlow.isEmailCopied = false;
        window.editAccessFlow.isConsoleOpened = false;
        window.editAccessFlow.isChecklistRevealed = false;
        window.editAccessFlow.setupFocusStage = 'copy';
        window.editAccessFlow.checklist = { email: false, countries: false, review: false };
    }
    _clearEditSetupChecklistTimer();
    if (window.editProjectFlow) {
        window.editProjectFlow.emailMode = false;
    }
    renderEditAccessSetup();
}

function closeEditModal(event) {
    if (event && event.target !== document.getElementById('edit-project-modal')) return;
    if (window.moderationRetestPending && window.moderationRetestPending.has(Number(projectToEdit))) return;
    var forceClose = !!(arguments[1] && arguments[1].force);
    if (!forceClose && _isEditModalDirty()) {
        _openEditUnsavedModal();
        return;
    }
    document.getElementById('edit-project-modal').classList.remove('active');
    // The same controls are reused by the next project's editor after a successful restart.
    var saveBtn = document.getElementById('t-editSave');
    if (typeof applyActionButtonProcessing === 'function') {
        applyActionButtonProcessing(saveBtn, false);
    } else if (saveBtn) {
        saveBtn.disabled = false;
    }
    var cancelBtn = document.getElementById('t-editCancel');
    if (cancelBtn) cancelBtn.disabled = false;
    setTimeout(() => {
        // A new editor may already be open while the previous close animation ends.
        if (document.getElementById('edit-project-modal').classList.contains('active')) return;
        projectToEdit = null;
        _editModalSnapshot = null;
        _editSaveAndCloseRequested = false;
        _editModalRestartMode = false;
        _editModalRetestContext = null;
        _applyEditModalRestartChrome(false);
        if (window.editProjectFlow) window.editProjectFlow.emailMode = false;
        renderEditAccessSetup();
        resetProjectForms();
        renderEditCreatedAtMeta();
    }, 300);
}

function syncEditAppIconPreview() {
    var iconInput = document.getElementById('edit-icon');
    var preview = document.getElementById('edit-icon-preview');
    var picker = document.getElementById('edit-icon-picker');
    if (!iconInput || !preview || !picker) return;
    var url = (iconInput.value || '').trim();
    if (url) {
        if (typeof resolveIconUrl === 'function') url = resolveIconUrl(url);
        preview.src = url;
        preview.style.display = 'block';
        picker.classList.add('has-icon');
    } else {
        preview.removeAttribute('src');
        preview.style.display = 'none';
        picker.classList.remove('has-icon');
    }
}

function onEditIconPreviewError() {
    var preview = document.getElementById('edit-icon-preview');
    if (preview) {
        preview.removeAttribute('src');
        preview.style.display = 'none';
    }
    var picker = document.getElementById('edit-icon-picker');
    if (picker) picker.classList.remove('has-icon');
}

function updateEditNameCounter() {
    var nameInput = document.getElementById('edit-name');
    var counter = document.getElementById('edit-name-counter');
    if (!nameInput || !counter) return;
    counter.textContent = (nameInput.value || '').length + '/30';
}

function copyEditPackageName() {
    var pkgInput = document.getElementById('edit-package');
    if (!pkgInput) return;
    var val = (pkgInput.value || '').trim();
    if (!val) return;
    try {
        navigator.clipboard.writeText(val).then(function() {
            if (typeof window.showToast === 'function') {
                window.showToast(window.t('packageCopiedToast', {}, lang) || 'Пакет скопирован');
            }
        }).catch(function() {});
    } catch (e) {}
}

window.syncEditAppIconPreview = syncEditAppIconPreview;
window.onEditIconPreviewError = onEditIconPreviewError;
window.updateEditNameCounter = updateEditNameCounter;
window.copyEditPackageName = copyEditPackageName;

function resetEditGoogleGroupToDefault() {
    if (window.editAccessFlow) {
        window.editAccessFlow.mode = 'standard_group';
        window.editAccessFlow.currentGroupUrl = '';
        window.editAccessFlow.isEmailCopied = false;
        window.editAccessFlow.isConsoleOpened = false;
        window.editAccessFlow.isChecklistRevealed = false;
        window.editAccessFlow.setupFocusStage = 'copy';
        window.editAccessFlow.checklist = { email: false, countries: false, review: false };
    }
    _clearEditSetupChecklistTimer();
    renderEditAccessSetup();
}

function _getEditAccessViewMeta() {
    var flow = window.editAccessFlow || {};
    if (flow.mode === 'email_list') {
        return {
            title: '✉️ ' + window.t('accessViewEmailMode', {}, lang),
            value: '',
            canCopy: false,
        };
    }
    if (flow.mode === 'custom_group') {
        return {
            title: '🔗 ' + window.t('accessViewCustomMode', {}, lang),
            value: String(flow.currentGroupUrl || flow.initialGroupUrl || '').trim(),
            canCopy: true,
        };
    }
    return {
        title: '👥 ' + window.t('accessViewStandardMode', {}, lang),
        value: (window.AccessSetupManager && typeof window.AccessSetupManager._defaultGroupUrl === 'function')
            ? window.AccessSetupManager._defaultGroupUrl()
            : 'https://groups.google.com/g/google-play-dev-test',
        canCopy: true,
    };
}

function updateEditSaveButtonState() {
    var btn = document.getElementById('t-editSave');
    if (!btn) return;
    if (btn.classList.contains('is-processing')) return;
    var canSave = true;
    if (window.AccessSetupManager && typeof window.AccessSetupManager.canSaveEdit === 'function') {
        canSave = !!window.AccessSetupManager.canSaveEdit();
    }
    btn.disabled = !canSave;
    btn.classList.toggle('is-locked', !canSave);
}

function renderEditAccessSetup() {
    var flow = window.editAccessFlow || {};
    var viewCard = document.getElementById('edit-access-view-card');
    var editShell = document.getElementById('edit-access-edit-shell');
    var inEditMode = flow.uiMode === 'edit';
    if (viewCard) viewCard.style.display = inEditMode ? 'none' : '';
    if (editShell) editShell.style.display = inEditMode ? '' : 'none';

    var viewMeta = _getEditAccessViewMeta();
    var viewTitle = document.getElementById('edit-access-view-title');
    var viewValue = document.getElementById('edit-access-view-value');
    var quickCopyBtn = document.getElementById('edit-access-quick-copy-btn');
    if (viewTitle) viewTitle.textContent = viewMeta.title;
    if (viewValue) {
        viewValue.textContent = viewMeta.value || '';
        viewValue.style.display = viewMeta.value ? '' : 'none';
    }
    if (quickCopyBtn) quickCopyBtn.style.display = viewMeta.canCopy ? '' : 'none';

    if (!inEditMode) {
        var changeBtn = document.getElementById('edit-access-change-btn');
        if (changeBtn && typeof projectToEdit !== 'undefined' && projectToEdit) {
            var project = myProjects.find(function(item) { return item.id === projectToEdit; });
            var isSetupCompleted = project ? project.is_setup_completed !== false : true;
            if (!isSetupCompleted) {
                changeBtn.textContent = window.t ? window.t('btnFinishSetup', {}, lang) : 'Завершить настройку';
                changeBtn.classList.remove('btn-secondary');
                changeBtn.classList.add('btn-primary');
            } else {
                changeBtn.textContent = window.t ? window.t('editAccessChangeBtn', {}, lang) : 'Изменить';
                changeBtn.classList.remove('btn-primary');
                changeBtn.classList.add('btn-secondary');
            }
        }
        updateEditSaveButtonState();
        return;
    }

    var mode = flow.mode || 'standard_group';
    var segStandard = document.getElementById('edit-seg-standard');
    var segCustom = document.getElementById('edit-seg-custom');
    if (segStandard) segStandard.classList.toggle('active', mode === 'standard_group');
    if (segCustom) segCustom.classList.toggle('active', mode === 'custom_group');

    var segControl = document.getElementById('edit-group-seg-control');
    var standardBlock = document.getElementById('edit-group-standard-block');
    var customBlock = document.getElementById('edit-group-custom-block');
    var emailBanner = document.getElementById('edit-email-mode-banner');
    var emailToggle = document.getElementById('edit-use-email-testing-btn');
    var isEmailMode = mode === 'email_list';

    if (segControl) segControl.style.display = isEmailMode ? 'none' : '';
    if (standardBlock) standardBlock.style.display = (!isEmailMode && mode === 'standard_group') ? '' : 'none';
    if (customBlock) customBlock.style.display = (!isEmailMode && mode === 'custom_group') ? '' : 'none';
    if (emailBanner) emailBanner.style.display = isEmailMode ? 'flex' : 'none';
    if (emailToggle) emailToggle.style.display = isEmailMode ? 'none' : '';

    var customInput = document.getElementById('edit-group');
    if (customInput && mode === 'custom_group') {
        customInput.value = String(flow.currentGroupUrl || '');
    }

    if (mode === 'standard_group') {
        syncEditStandardGroupUiState();
    }

    updateEditSaveButtonState();
}

function enterEditAccessMode() {
    if (!window.editAccessFlow) return;
    var flow = window.editAccessFlow;
    flow.uiMode = 'edit';
    flow.isEmailCopied = false;
    flow.isConsoleOpened = false;
    flow.isChecklistRevealed = false;
    flow.setupFocusStage = 'copy';
    flow.checklist = { email: false, countries: false, review: false };
    _clearEditSetupChecklistTimer();
    if (window.editProjectFlow) {
        window.editProjectFlow.emailMode = flow.mode === 'email_list';
    }
    renderEditAccessSetup();
}

function cancelEditAccessMode() {
    var flow = window.editAccessFlow || {};
    flow.uiMode = 'view';
    flow.mode = flow.initialMode || 'standard_group';
    flow.currentGroupUrl = flow.mode === 'custom_group' ? String(flow.initialGroupUrl || '') : '';
    flow.isEmailCopied = false;
    flow.isConsoleOpened = false;
    flow.isChecklistRevealed = false;
    flow.setupFocusStage = 'copy';
    flow.checklist = { email: false, countries: false, review: false };
    _clearEditSetupChecklistTimer();
    if (window.editProjectFlow) {
        window.editProjectFlow.emailMode = flow.mode === 'email_list';
    }
    renderEditAccessSetup();
}

function setEditAccessTab(mode) {
    if (!window.editAccessFlow) return;
    var nextMode = mode || 'standard_group';
    var flow = window.editAccessFlow;
    if (nextMode === 'standard_group' && flow.mode !== 'standard_group' && flow.initialMode !== 'standard_group' && !flow.migrationWarnShown) {
        flow.migrationWarnShown = true;
        var warnText = window.t('editAccessMigrationWarning', {}, lang);
        if (typeof window.showToast === 'function') window.showToast(warnText);
        else if (tg && typeof tg.showAlert === 'function') tg.showAlert(warnText);
        else alert(warnText);
    }
    flow.mode = nextMode;
    if (nextMode !== 'custom_group') {
        flow.currentGroupUrl = '';
    }
    flow.isEmailCopied = false;
    flow.isConsoleOpened = false;
    flow.isChecklistRevealed = false;
    flow.setupFocusStage = 'copy';
    flow.checklist = { email: false, countries: false, review: false };
    _clearEditSetupChecklistTimer();
    if (window.editProjectFlow) {
        window.editProjectFlow.emailMode = nextMode === 'email_list';
    }
    renderEditAccessSetup();
}

function onEditAccessGroupInput() {
    if (!window.editAccessFlow) return;
    var input = document.getElementById('edit-group');
    window.editAccessFlow.currentGroupUrl = String((input && input.value) || '').trim();
    updateEditSaveButtonState();
}

function copyEditAccessValue() {
    var viewMeta = _getEditAccessViewMeta();
    var value = String(viewMeta.value || '').trim();
    if (!value) return;
    try {
        navigator.clipboard.writeText(value).then(function() {
            if (typeof window.showToast === 'function') window.showToast(window.t('emailCopiedToast', {}, lang));
        }).catch(function() {});
    } catch (e) {}
}

function copyEditAccessStandardEmail() {
    var value = (window.AccessSetupManager && window.AccessSetupManager._standardEmail)
        ? window.AccessSetupManager._standardEmail()
        : 'google-play-dev-test@googlegroups.com';
    var _done = function () {
        if (window.editAccessFlow) {
            window.editAccessFlow.isEmailCopied = true;
            window.editAccessFlow.setupFocusStage = 'help';
        }
        _scheduleEditChecklistReveal();
        syncEditStandardGroupUiState();
        updateEditSaveButtonState();
        if (typeof window.showToast === 'function') window.showToast(window.t('emailCopiedToast', {}, lang));
    };
    try {
        navigator.clipboard.writeText(value).then(_done).catch(_done);
    } catch (e) {
        _done();
    }
}

function onEditAccessConsoleClick() {
    if (window.editAccessFlow) {
        window.editAccessFlow.isConsoleOpened = true;
        window.editAccessFlow.isChecklistRevealed = true;
        window.editAccessFlow.setupFocusStage = 'checklist';
    }
    _clearEditSetupChecklistTimer();
    syncEditStandardGroupUiState();
    updateEditSaveButtonState();
    var targetUrl = 'https://play.google.com/console/';
    try {
        if (tg && typeof tg.openLink === 'function') {
            tg.openLink(targetUrl);
            return;
        }
    } catch (e) {}
    try {
        window.open(targetUrl, '_blank', 'noopener');
    } catch (e) {}
}

function onEditAccessChecklistChange(item, checked) {
    if (!window.editAccessFlow) return;
    if (!window.editAccessFlow.checklist) {
        window.editAccessFlow.checklist = { email: false, countries: false, review: false };
    }
    window.editAccessFlow.checklist[item] = !!checked;
    if (window.AccessSetupManager && window.AccessSetupManager.isChecklistComplete()) {
        window.editAccessFlow.setupFocusStage = 'done';
    }
    syncEditStandardGroupUiState();
    updateEditSaveButtonState();
}

function enableEditEmailTestingMode() {
    openEmailTestingModal('edit');
}

function copyEmail() {
    const _toast = function () {
        const msg = window.t('emailCopiedToast', {}, lang);
        if (typeof window.showToast === 'function') window.showToast(msg);
    };
    const _done = function () {
        if (tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
        unlockSetupChecklist();
        _toast();
    };
    try {
        navigator.clipboard.writeText('google-play-dev-test@googlegroups.com').then(_done).catch((error) => {
            console.error('Failed to copy text: ', error);
            _done();
        });
    } catch (e) {
        _done();
    }
}

function onSetupConsoleClick() {
    const targetUrl = 'https://play.google.com/console/';
    if (window.addProjectFlow) {
        window.addProjectFlow.isConsoleOpened = true;
        window.addProjectFlow.isChecklistRevealed = true;
        window.addProjectFlow.setupFocusStage = 'checklist';
    }
    _clearAddSetupChecklistTimer();
    syncStandardGroupUiState();
    evaluateAddStages();
    if (tg.HapticFeedback) tg.HapticFeedback.impactOccurred('light');
    try {
        if (tg && typeof tg.openLink === 'function') {
            tg.openLink(targetUrl);
            return;
        }
    } catch (e) {
        console.error('Failed to open Play Console via tg.openLink', e);
    }
    try {
        window.open(targetUrl, '_blank', 'noopener');
    } catch (e) {
        console.error('Failed to open Play Console link', e);
    }
}

function syncStandardGroupUiState() {
    const flow = window.addProjectFlow || {};
    const isEmailCopied = !!flow.isEmailCopied;
    const isConsoleOpened = !!flow.isConsoleOpened;
    const isChecklistRevealed = !!flow.isChecklistRevealed;
    const focusStage = flow.setupFocusStage || (isEmailCopied ? 'help' : 'copy');
    const isStandard = !!(document.getElementById('seg-standard') && document.getElementById('seg-standard').classList.contains('active'));
    const isEmailMode = !!flow.emailMode;
    const inStandardFlow = isStandard && !isEmailMode;

    const copyBtn = document.getElementById('setup-email-copy-btn');
    const copyIcon = document.getElementById('setup-email-copy-icon');
    if (copyBtn) {
        copyBtn.classList.toggle('is-done', isEmailCopied);
        copyBtn.classList.toggle('setup-pulse-accent', inStandardFlow && focusStage === 'copy');
    }
    if (copyIcon) copyIcon.textContent = isEmailCopied ? '✅' : '📋';

    const actionsReveal = document.getElementById('setup-actions-reveal');
    if (actionsReveal) {
        actionsReveal.classList.toggle('is-open', inStandardFlow && isEmailCopied);
    }

    const helpBtn = document.querySelector('#setup-actions-reveal .setup-help-btn');
    if (helpBtn) {
        helpBtn.classList.toggle('setup-pulse-accent', inStandardFlow && focusStage === 'help');
    }

    const consoleBtn = document.getElementById('setup-console-btn');
    const consoleBtnLabel = document.getElementById('setup-console-btn-label');
    if (consoleBtn) {
        consoleBtn.classList.toggle('is-opened', isConsoleOpened);
        consoleBtn.classList.toggle('setup-pulse-accent', inStandardFlow && focusStage === 'console');
    }
    if (consoleBtnLabel) {
        consoleBtnLabel.textContent = window.t(isConsoleOpened ? 'goToPlayConsoleOpened' : 'publicGroupOpenConsoleBtn', {}, lang);
    }

    const checklistReveal = document.getElementById('setup-checklist-reveal');
    if (checklistReveal) {
        checklistReveal.classList.toggle('is-open', inStandardFlow && isChecklistRevealed);
    }

    ['check-email', 'check-countries', 'check-review'].forEach(function (id) {
        const box = document.getElementById(id);
        if (!box) return;
        box.disabled = !(inStandardFlow && isChecklistRevealed);
    });

    const checklistComplete = isAddChecklistComplete();
    if (checklistComplete && flow.setupFocusStage === 'checklist') {
        flow.setupFocusStage = 'done';
    }
    const activeFocusStage = flow.setupFocusStage || focusStage;

    const checklist = document.getElementById('setup-checklist');
    if (checklist) {
        checklist.classList.toggle('unlocked', inStandardFlow && isChecklistRevealed);
        checklist.classList.toggle(
            'setup-checklist-pulse',
            inStandardFlow && isChecklistRevealed && activeFocusStage === 'checklist' && !checklistComplete
        );
    }

    const lockHint = document.getElementById('setup-checklist-lock');
    if (lockHint) lockHint.style.display = (inStandardFlow && isChecklistRevealed) ? 'none' : '';
}

function syncEditStandardGroupUiState() {
    var flow = window.editAccessFlow || {};
    var isEmailCopied = !!flow.isEmailCopied;
    var isConsoleOpened = !!flow.isConsoleOpened;
    var isChecklistRevealed = !!flow.isChecklistRevealed;
    var focusStage = flow.setupFocusStage || (isEmailCopied ? 'help' : 'copy');
    var inStandardFlow = flow.mode === 'standard_group';

    var copyBtn = document.getElementById('edit-setup-email-copy-btn');
    var copyIcon = document.getElementById('edit-setup-email-copy-icon');
    if (copyBtn) {
        copyBtn.classList.toggle('is-done', isEmailCopied);
        copyBtn.classList.toggle('setup-pulse-accent', inStandardFlow && focusStage === 'copy');
    }
    if (copyIcon) copyIcon.textContent = isEmailCopied ? '✅' : '📋';

    var actionsReveal = document.getElementById('edit-setup-actions-reveal');
    if (actionsReveal) {
        actionsReveal.classList.toggle('is-open', inStandardFlow && isEmailCopied);
    }

    var helpBtn = document.querySelector('#edit-setup-actions-reveal .setup-help-btn');
    if (helpBtn) {
        helpBtn.classList.toggle('setup-pulse-accent', inStandardFlow && focusStage === 'help');
    }

    var consoleBtn = document.getElementById('edit-setup-console-btn');
    var consoleBtnLabel = document.getElementById('edit-setup-console-btn-label');
    if (consoleBtn) {
        consoleBtn.classList.toggle('is-opened', isConsoleOpened);
        consoleBtn.classList.toggle('setup-pulse-accent', inStandardFlow && focusStage === 'console');
    }
    if (consoleBtnLabel) {
        consoleBtnLabel.textContent = window.t(isConsoleOpened ? 'goToPlayConsoleOpened' : 'publicGroupOpenConsoleBtn', {}, lang);
    }

    var checklistReveal = document.getElementById('edit-setup-checklist-reveal');
    if (checklistReveal) {
        checklistReveal.classList.toggle('is-open', inStandardFlow && isChecklistRevealed);
    }

    ['edit-check-email', 'edit-check-countries', 'edit-check-review'].forEach(function (id) {
        var box = document.getElementById(id);
        if (!box) return;
        if (id === 'edit-check-email') box.checked = !!(flow.checklist && flow.checklist.email);
        if (id === 'edit-check-countries') box.checked = !!(flow.checklist && flow.checklist.countries);
        if (id === 'edit-check-review') box.checked = !!(flow.checklist && flow.checklist.review);
        box.disabled = !(inStandardFlow && isChecklistRevealed);
    });

    var checklistComplete = !!(window.AccessSetupManager && window.AccessSetupManager.isChecklistComplete());
    if (checklistComplete && flow.setupFocusStage === 'checklist') {
        flow.setupFocusStage = 'done';
    }
    var activeFocusStage = flow.setupFocusStage || focusStage;

    var checklist = document.getElementById('edit-setup-checklist');
    if (checklist) {
        checklist.classList.toggle('unlocked', inStandardFlow && isChecklistRevealed);
        checklist.classList.toggle(
            'setup-checklist-pulse',
            inStandardFlow && isChecklistRevealed && activeFocusStage === 'checklist' && !checklistComplete
        );
    }
}

function unlockSetupChecklist() {
    if (window.addProjectFlow) {
        window.addProjectFlow.emailCopied = true;
        window.addProjectFlow.isEmailCopied = true;
        window.addProjectFlow.setupFocusStage = 'help';
    }
    _scheduleAddChecklistReveal();
    syncStandardGroupUiState();
    evaluateAddStages();
}

document.addEventListener('click', (event) => {
    const summary = event.target.closest('details > summary');
    if (!summary || summary.closest('.lws-card .live-metrics-slot')) return;
    event.preventDefault();
    event.stopPropagation();
    toggleDetailsWithAnimation(summary.parentElement);
});

/* ── Project Details Modal ────────────────────────── */
var _ownerDetailProfileCache = {};
var _ownerDetailProfileInflight = {};
var OWNER_DETAIL_PROFILE_TTL_MS = 5 * 60 * 1000;

function getOwnerDetailProfileCached(ownerId) {
    const key = String(Number(ownerId || 0) || '');
    if (!key || key === '0') return null;
    const entry = _ownerDetailProfileCache[key];
    if (entry && entry.profile && typeof entry.profile === 'object') {
        return entry.profile;
    }
    if (typeof _dossierProfilesCache !== 'undefined' && _dossierProfilesCache[key]) {
        return _dossierProfilesCache[key];
    }
    return null;
}

function isOwnerDetailProfileFresh(ownerId) {
    const key = String(Number(ownerId || 0) || '');
    const entry = _ownerDetailProfileCache[key];
    if (!entry || !entry.profile) return false;
    return (Date.now() - Number(entry.fetchedAt || 0)) < OWNER_DETAIL_PROFILE_TTL_MS;
}

function setOwnerDetailProfileCache(ownerId, profile) {
    const key = String(Number(ownerId || 0) || '');
    if (!key || key === '0' || !profile || typeof profile !== 'object') return;
    _ownerDetailProfileCache[key] = { profile: profile, fetchedAt: Date.now() };
    if (typeof _dossierProfilesCache !== 'undefined') {
        _dossierProfilesCache[key] = Object.assign({}, _dossierProfilesCache[key] || {}, profile);
    }
}

function applyOwnerProfileIdentityToTest(test, profileData) {
    if (!test || !profileData) return;
    if (profileData.full_name) test.owner_full_name = profileData.full_name;
    if (profileData.username) test.owner_username = profileData.username;
    if (profileData.avatar_url) test.owner_avatar_url = profileData.avatar_url;
    if (typeof profileData.karma !== 'undefined') test.owner_karma = profileData.karma;
    if (typeof profileData.avg_handle_hours !== 'undefined') {
        test.owner_avg_handle_hours = profileData.avg_handle_hours;
    }
    if (typeof profileData.owner_pending_open !== 'undefined') {
        test.owner_pending_open = Number(profileData.owner_pending_open || 0);
    }
    if (typeof profileData.owner_accepted_total !== 'undefined') {
        test.owner_accepted_total = Number(profileData.owner_accepted_total || 0);
    }
    if (typeof profileData.owner_acceptance_rate_pct !== 'undefined') {
        test.owner_acceptance_rate_pct = profileData.owner_acceptance_rate_pct == null || profileData.owner_acceptance_rate_pct === ''
            ? null
            : Number(profileData.owner_acceptance_rate_pct);
    }
}

function applyOwnerProfileToOpenDetailsModal(profileData, test, ownerId) {
    if (!profileData || !test) return;
    applyOwnerProfileIdentityToTest(test, profileData);

    const currentModal = document.getElementById('project-details-modal');
    if (!currentModal || !currentModal.classList.contains('active') || String(currentModal.dataset.appId) !== String(test.id)) {
        return;
    }

    const updatedDispName = test.owner_full_name || (test.owner_username ? '@' + String(test.owner_username).replace(/^@+/, '') : '');
    const updatedMainName = updatedDispName || window.t('idLabel', { id: ownerId }, lang);
    const updatedSubName = (test.owner_full_name && test.owner_username) ? '@' + String(test.owner_username).replace(/^@+/, '') : '';

    const avatarEl = document.getElementById('detail-owner-avatar');
    if (avatarEl) {
        const updatedLetter = updatedMainName.replace(/^@+/, '').charAt(0).toUpperCase();
        let newInner = '';
        if (test.owner_avatar_url) {
            newInner += '<img src="' + window.escapeHTML(test.owner_avatar_url) + '" onerror="this.style.display=\'none\'; this.nextElementSibling.style.display=\'flex\';" style="display:block; width: 100%; height: 100%; object-fit: cover; border-radius: 50%;">';
        }
        newInner += '<span style="' + (test.owner_avatar_url ? 'display:none;' : 'display:flex; justify-content:center; align-items:center; width:100%; height:100%; color:#fff; font-weight:700;') + '">' + window.escapeHTML(updatedLetter) + '</span>';
        avatarEl.innerHTML = newInner;
    }

    const nameEl = document.getElementById('detail-owner-name');
    if (nameEl) nameEl.textContent = updatedMainName;

    const rowTextContainer = nameEl ? nameEl.parentElement : null;
    if (rowTextContainer) {
        let usernameEl = document.getElementById('detail-owner-username');
        if (updatedSubName) {
            if (!usernameEl) {
                usernameEl = document.createElement('div');
                usernameEl.id = 'detail-owner-username';
                usernameEl.className = 'detail-owner-username notranslate';
                usernameEl.style.fontSize = '13px';
                usernameEl.style.color = 'var(--tg-theme-link-color, var(--link-color, #3390ec))';
                usernameEl.style.fontWeight = '500';
                rowTextContainer.insertBefore(usernameEl, document.getElementById('detail-owner-status'));
            }
            usernameEl.textContent = updatedSubName;
        } else if (usernameEl) {
            usernameEl.remove();
        }
    }

    updateOwnerDetailMetricsFromProfile(profileData, test);
}

function fetchOwnerDetailProfile(ownerId, options) {
    options = options || {};
    const force = !!options.force;
    const key = String(Number(ownerId || 0) || '');
    if (!key || key === '0') return Promise.resolve(null);

    if (!force && isOwnerDetailProfileFresh(ownerId)) {
        return Promise.resolve(getOwnerDetailProfileCached(ownerId));
    }
    if (_ownerDetailProfileInflight[key]) {
        return _ownerDetailProfileInflight[key];
    }

    _ownerDetailProfileInflight[key] = fetch(API_BASE + '/users/' + ownerId + '/profile')
        .then(function(resp) {
            if (!resp.ok) throw new Error('profile_http_' + resp.status);
            return resp.json();
        })
        .then(function(profileData) {
            setOwnerDetailProfileCache(ownerId, profileData);
            return profileData;
        })
        .catch(function(err) {
            console.error('Failed to fetch developer profile in details modal:', err);
            return getOwnerDetailProfileCached(ownerId);
        })
        .finally(function() {
            delete _ownerDetailProfileInflight[key];
        });

    return _ownerDetailProfileInflight[key];
}

function _ownerDetailReliabilityMetric(profile) {
    const state = (typeof getDossierReliabilityState === 'function')
        ? getDossierReliabilityState(profile || {})
        : { isNewbie: true, reliabilityPct: 0, reliabilityText: window.t('dossierNewbie', {}, lang) || '—' };
    const status = String((profile && profile.reliability_status) || (state.isNewbie ? 'newbie' : '') || '').toLowerCase();
    let metricClass = 'metric-card-neutral';
    if (!state.isNewbie) {
        if (status === 'bad' || state.reliabilityPct < 65) metricClass = 'metric-card-danger';
        else if (status === 'minimal' || state.reliabilityPct < 80) metricClass = 'metric-card-warning';
        else metricClass = 'metric-card-success';
    }
    const value = state.isNewbie
        ? (window.t('reliabilityDashStatus_newbie', {}, lang) || state.reliabilityText || '—')
        : (String(state.reliabilityPct) + ' %');
    const statusText = state.isNewbie ? '' : (window.t('reliabilityDashStatus_' + status, {}, lang) || state.reliabilityText || '');
    return { value: value, statusText: statusText, metricClass: metricClass };
}

function _ownerDetailSprintValue(profile) {
    const rankRaw = profile && profile.season_rank;
    const rank = rankRaw != null ? Number(rankRaw) : null;
    if (rank && rank > 0) {
        return window.t('metricSprintPosition', { rank: Math.round(rank) }, lang) || ('#' + Math.round(rank));
    }
    return '—';
}

function _ownerDetailSlaCell(hoursRaw) {
    const sla = (typeof window.formatOwnerSlaDisplay === 'function')
        ? window.formatOwnerSlaDisplay(hoursRaw)
        : { label: '—', tone: '', hasValue: false };
    const icon = (typeof window.getMaterialAcuteIconSvg === 'function')
        ? window.getMaterialAcuteIconSvg('detail-owner-sla-icon')
        : '<span aria-hidden="true">⏱</span>';
    const toneClass = sla.tone === 'slow'
        ? ' detail-owner-sla--slow'
        : (sla.tone === 'fast' ? ' detail-owner-sla--fast' : '');
    const toast = window.t('feedbackSlaChipToast', {}, lang)
        || (lang === 'ru' ? 'Скорость обработки отзывов/фидбэков' : 'Review/feedback processing speed');
    return {
        html: '<button type="button" class="metric-card metric-card-clickable metric-card-neutral detail-owner-sla-card' + toneClass + '" onclick="event.stopPropagation(); showToast(\'' +
            String(toast).replace(/'/g, "\\'") + '\')">' +
            '<div class="metric-card-top"><span class="metric-label">' + window.escapeHTML(window.t('detailOwnerProcessingSpeed', {}, lang) || (lang === 'ru' ? 'Скорость обработки' : 'Processing speed')) + '</span></div>' +
            '<div class="metric-value detail-owner-sla-value">' + icon + '<span>' + window.escapeHTML(sla.label) + '</span></div>' +
        '</button>',
    };
}

function buildOwnerDetailMetricsHtml(profile, test) {
    profile = profile || {};
    test = test || {};
    const reliability = _ownerDetailReliabilityMetric(profile);
    const karmaRaw = typeof profile.karma !== 'undefined' ? profile.karma
        : (typeof test.owner_karma !== 'undefined' ? test.owner_karma : test.ownerKarma);
    const karma = Number.isFinite(Number(karmaRaw)) ? Number(karmaRaw) : 0;
    const karmaText = (typeof formatUiAmount === 'function') ? formatUiAmount(karma, 1) : String(karma);
    const sprintValue = _ownerDetailSprintValue(profile);
    const hoursRaw = (profile.avg_handle_hours != null && profile.avg_handle_hours !== '')
        ? profile.avg_handle_hours
        : (test.owner_avg_handle_hours != null ? test.owner_avg_handle_hours : test.avg_handle_hours);
    const slaCell = _ownerDetailSlaCell(hoursRaw);

    const bugs = Number(profile.bugs_count || 0);
    const ideas = Number(profile.ideas_count || 0);
    const reviews = Number(profile.play_reviews_count || 0);
    const completedTests = profile.completed_tests;
    const completedLabel = (completedTests == null || completedTests === '')
        ? '—'
        : String(Number(completedTests) || 0);
    const activeTesters = Number(test.active_testers_count || 0);

    const statusTextHtml = reliability.statusText
        ? '<span class="metric-value-status" style="font-size: 11px; opacity: 0.85; font-weight: normal; margin-left: 4px;">(' + window.escapeHTML(reliability.statusText) + ')</span>'
        : '';

    return '' +
        '<div class="detail-owner-meta-line" id="detail-owner-meta-line">' +
            window.escapeHTML(window.t('detailOwnerTestsLabel', { count: completedLabel }, lang) || ((lang === 'ru' ? 'Тестирует: ' : 'Tests: ') + completedLabel)) +
            ' · ' +
            window.escapeHTML(window.t('detail_testers_label', { count: activeTesters }, lang)) +
        '</div>' +
        '<div class="metrics-grid detail-owner-metrics-grid" id="detail-owner-metrics-grid">' +
            '<div class="metric-card ' + reliability.metricClass + '" id="detail-owner-metric-reliability">' +
                '<div class="metric-card-top"><span class="metric-label">' + window.escapeHTML(window.t('metricReliabilityV2', {}, lang) || window.t('metricReliability', {}, lang)) + '</span></div>' +
                '<div class="metric-value" id="detail-owner-reliability-value">' + window.escapeHTML(reliability.value) + statusTextHtml + '</div>' +
            '</div>' +
            '<div class="metric-card metric-card-gold" id="detail-owner-metric-karma">' +
                '<div class="metric-card-top"><span class="metric-label">' + window.escapeHTML(window.t('metricKarma', {}, lang)) + '</span></div>' +
                '<div class="metric-value" id="detail-owner-karma-value">' + window.escapeHTML(karmaText) + ' <span class="metric-value-mark">' + (typeof window.karmaIconHtml === 'function' ? window.karmaIconHtml('karma-yin-icon--inline') : '☯️') + '</span></div>' +
            '</div>' +
            '<div class="metric-card metric-card-neutral metric-card-sprint" id="detail-owner-metric-sprint">' +
                '<div class="metric-card-top"><span class="metric-label">' + window.escapeHTML(window.t('metricSprintPositionLabel', {}, lang) || (lang === 'ru' ? 'Место в спринте' : 'Sprint place')) + '</span></div>' +
                '<div class="metric-value metric-value--sprint" id="detail-owner-sprint-value">' + window.escapeHTML(sprintValue) + '</div>' +
            '</div>' +
            slaCell.html +
        '</div>' +
        '<div class="detail-owner-contrib" id="detail-owner-contrib">' +
            '<div class="detail-owner-contrib-title">' + window.escapeHTML(window.t('detailOwnerCommunityTitle', {}, lang) || (lang === 'ru' ? 'Вклад в сообщество за все время' : 'Community contribution (all time)')) + '</div>' +
            '<div class="detail-owner-contrib-row">' +
                '<span class="detail-owner-contrib-item" id="detail-owner-bugs">' + window.escapeHTML(window.t('detailOwnerBugsShort', { count: bugs }, lang) || ('🐞 ' + (lang === 'ru' ? 'Баги' : 'Bugs') + ' ' + bugs)) + '</span>' +
                '<span class="detail-owner-contrib-item" id="detail-owner-ideas">' + window.escapeHTML(window.t('detailOwnerIdeasShort', { count: ideas }, lang) || ('💡 ' + (lang === 'ru' ? 'Идей' : 'Ideas') + ' ' + ideas)) + '</span>' +
                '<span class="detail-owner-contrib-item" id="detail-owner-reviews">' + window.escapeHTML(window.t('detailOwnerReviewsShort', { count: reviews }, lang) || ('⭐️ ' + (lang === 'ru' ? 'Отзывы' : 'Reviews') + ' ' + reviews)) + '</span>' +
            '</div>' +
        '</div>';
}

function updateOwnerDetailMetricsFromProfile(profile, test) {
    profile = profile || {};
    test = test || {};
    const grid = document.getElementById('detail-owner-metrics-grid');
    const contrib = document.getElementById('detail-owner-contrib');
    const meta = document.getElementById('detail-owner-meta-line');
    if (!grid && !contrib && !meta) return;

    const reliability = _ownerDetailReliabilityMetric(profile);
    const reliabilityCard = document.getElementById('detail-owner-metric-reliability');
    const reliabilityValueEl = document.getElementById('detail-owner-reliability-value');
    if (reliabilityCard) {
        reliabilityCard.className = 'metric-card ' + reliability.metricClass;
    }
    if (reliabilityValueEl) {
        const statusTextHtml = reliability.statusText
            ? ' <span class="metric-value-status" style="font-size: 11px; opacity: 0.85; font-weight: normal; margin-left: 4px;">(' + window.escapeHTML(reliability.statusText) + ')</span>'
            : '';
        reliabilityValueEl.innerHTML = window.escapeHTML(reliability.value) + statusTextHtml;
    }

    const karmaRaw = typeof profile.karma !== 'undefined' ? profile.karma : test.owner_karma;
    const karma = Number.isFinite(Number(karmaRaw)) ? Number(karmaRaw) : 0;
    const karmaEl = document.getElementById('detail-owner-karma-value');
    if (karmaEl) {
        const karmaText = (typeof formatUiAmount === 'function') ? formatUiAmount(karma, 1) : String(karma);
        karmaEl.innerHTML = window.escapeHTML(karmaText) + ' <span class="metric-value-mark">' + (typeof window.karmaIconHtml === 'function' ? window.karmaIconHtml('karma-yin-icon--inline') : '☯️') + '</span>';
    }

    const sprintEl = document.getElementById('detail-owner-sprint-value');
    if (sprintEl) {
        sprintEl.textContent = _ownerDetailSprintValue(profile);
    }

    const hoursRaw = (profile.avg_handle_hours != null && profile.avg_handle_hours !== '')
        ? profile.avg_handle_hours
        : (test.owner_avg_handle_hours != null ? test.owner_avg_handle_hours : test.avg_handle_hours);
    const slaWrap = grid ? grid.querySelector('.detail-owner-sla-card') : null;
    if (slaWrap && grid) {
        const tmp = document.createElement('div');
        tmp.innerHTML = _ownerDetailSlaCell(hoursRaw).html;
        const next = tmp.firstElementChild;
        if (next) slaWrap.replaceWith(next);
    }

    const bugs = Number(profile.bugs_count || 0);
    const ideas = Number(profile.ideas_count || 0);
    const reviews = Number(profile.play_reviews_count || 0);
    const bugsEl = document.getElementById('detail-owner-bugs');
    const ideasEl = document.getElementById('detail-owner-ideas');
    const reviewsEl = document.getElementById('detail-owner-reviews');
    if (bugsEl) bugsEl.textContent = window.t('detailOwnerBugsShort', { count: bugs }, lang) || ('🐞 Баги ' + bugs);
    if (ideasEl) ideasEl.textContent = window.t('detailOwnerIdeasShort', { count: ideas }, lang) || ('💡 Идей ' + ideas);
    if (reviewsEl) reviewsEl.textContent = window.t('detailOwnerReviewsShort', { count: reviews }, lang) || ('⭐️ Отзывы ' + reviews);

    if (meta) {
        const completedLabel = String(Number(profile.completed_tests || 0) || 0);
        const activeTesters = Number(test.active_testers_count || 0);
        meta.textContent =
            (window.t('detailOwnerTestsLabel', { count: completedLabel }, lang) || ((lang === 'ru' ? 'Тестирует: ' : 'Tests: ') + completedLabel)) +
            ' · ' +
            (window.t('detail_testers_label', { count: activeTesters }, lang));
    }
}

function openProjectDetailsModal(appId) {
    if (tg.HapticFeedback) tg.HapticFeedback.impactOccurred('light');
    const test = myTests.find(function (t) { return t.id === appId; });
    if (!test) return;

    const body = document.getElementById('project-details-body');
    if (!body) return;

    if (test.is_external) {
        renderExternalProjectDetailsModal(test, body);
        var externalModal = document.getElementById('project-details-modal');
        if (externalModal) {
            externalModal.dataset.appId = String(Number(test.id) || '');
            externalModal.classList.add('active');
        }
        return;
    }

    const safeName = window.escapeHTML(test.name || window.t('unknownLabel', {}, lang));
    const safePackage = window.escapeHTML(test.package || '');
    const ownerIdForProfile = Number(test.owner_id || 0);
    const cachedOwnerProfile = getOwnerDetailProfileCached(ownerIdForProfile) || null;
    if (cachedOwnerProfile) {
        applyOwnerProfileIdentityToTest(test, cachedOwnerProfile);
    }
    const safeOwnerUsername = escapeInlineJsString(test.owner_username || '');
    const ownerAvatarUrl = String(test.owner_avatar_url || '').trim();
    const nameForHash = test.owner_username || test.owner_full_name || '?';
    const avatarHue = ((Number(test.owner_id || 0) * 73 + 17) % 360);
    const letter = nameForHash.replace(/^@+/, '').charAt(0).toUpperCase();

    const ownerAvatarHtml = '<div id="detail-owner-avatar" class="avatar" style="background-color: hsl(' + avatarHue + ', 55%, 38%); position: relative; overflow: hidden; display: flex; align-items: center; justify-content: center; border-radius: 50%; width: 52px; height: 52px; font-size: 18px; font-weight: 700; color: #fff; flex-shrink: 0; user-select: none;">' +
        (ownerAvatarUrl ? '<img src="' + window.escapeHTML(ownerAvatarUrl) + '" onerror="this.style.display=\'none\'; this.nextElementSibling.style.display=\'flex\';" style="display:block; width: 100%; height: 100%; object-fit: cover; border-radius: 50%;">' : '') +
        '<span style="' + (ownerAvatarUrl ? 'display:none;' : 'display:flex; justify-content:center; align-items:center; width:100%; height:100%; color:#fff; font-weight:700;') + '">' + window.escapeHTML(letter) + '</span>' +
    '</div>';

    const dispName = test.owner_full_name || (test.owner_username ? '@' + test.owner_username.replace(/^@+/, '') : '');
    const mainName = dispName || window.t('idLabel', { id: test.owner_id || 0 }, lang);
    const subName = (test.owner_full_name && test.owner_username) ? '@' + test.owner_username.replace(/^@+/, '') : '';
    const subNameHtml = subName
        ? '<div id="detail-owner-username" class="detail-owner-username notranslate" style="font-size: 13px; color: var(--tg-theme-link-color, var(--link-color, #3390ec)); font-weight: 500;">' + window.escapeHTML(subName) + '</div>'
        : '';
    const timelineMeta = getTestingTimelineMeta(test);
    const userTestingDay = timelineMeta.userTestingDay;
    const skips = Number(test.skips_count || 0);
    const totalCheckins = Number(test.checkins_count || 0);
    const daysSinceCreated = Number(test.days_since_publish || 0);
    const left = _isProjectSyncedSafe(test)
        ? Math.max(0, 14 - getProjectSyncStartDay(test))
        : Math.max(0, 14 - daysSinceCreated);
    const potential = totalCheckins + left;
    const ownerActivity = getOwnerActivityMeta(test.last_owner_activity);
    const ownerKarmaRaw = (cachedOwnerProfile && typeof cachedOwnerProfile.karma !== 'undefined')
        ? cachedOwnerProfile.karma
        : (test && typeof test.owner_karma !== 'undefined' ? test.owner_karma : test.ownerKarma);
    const ownerKarma = Number.isFinite(Number(ownerKarmaRaw)) ? Number(ownerKarmaRaw) : 0;
    const hasPlayReviewRequest = !!test.request_reviews && (window.LiveReviewQualityPolicy?.externalAllowed(test) ?? test.phase !== 'live');
    const rewardsSummary = (test && test.rewards_summary && typeof test.rewards_summary === 'object') ? test.rewards_summary : {};
    const playReviewStatus = typeof window.getPlayReviewStatus === 'function'
        ? window.getPlayReviewStatus(test)
        : String(test.play_review_status || (test.play_feedback_submitted ? 'pending' : 'none')).toLowerCase();
    const reviewRejected = playReviewStatus === 'rejected' || !!rewardsSummary.review_rejected;
    const reviewConfirmed = playReviewStatus === 'approved';
    const reviewPending = playReviewStatus === 'pending';
    const reviewPlatformKarma = Number(rewardsSummary.review_platform_karma || 0);
    const reviewOwnerBoostBust = Number(rewardsSummary.review_owner_boost_bust || 0);
    const reviewOwnerBoostKarma = Number(rewardsSummary.review_owner_boost_karma || 0);
    const hasGuestOrigin = hasGuestLinkRelationship(test);

    let currentGoogleDay = timelineMeta.currentGoogleDay;
    let projectDaysLeft = timelineMeta.projectDaysLeft;
    let expectedTotalDays = timelineMeta.expectedTotalDays;
    let overtimeDays = timelineMeta.overtimeDays;
    const progressData = buildGrantProgressSegments(test, userTestingDay, expectedTotalDays, { hideOvertimeRow: timelineMeta.isSynced });
    const isIssueBlocked = !!test.issue_reported_at && !test.issue_fixed_at;
    const showIssueActionInDetails = test.status !== 'new' && test.status !== 'done';

    const syncHtml = (() => {
        if (!timelineMeta.isSynced) return '';
        const extraPaid = Number(test.paid_protection_days || test.purchased_protection_days || 0);
        const poolAmount = Number(test.protection_bust_pool || 0);
        const finishDateText = window.escapeHTML(formatDdMmYyyy(timelineMeta.finishDate));
        
        const isPendingCompletion = String(test.app_status || test.status || '').toLowerCase() === 'pending_completion';
        const isKickedSoft = !!(test.is_kicked_soft || String(test.progress_status || '').toLowerCase() === 'kicked_by_owner');
        const createdTime = test.created_at ? new Date(test.created_at).getTime() : Date.now();
        const pendingStartedAt = test.pending_completion_started_at ? new Date(test.pending_completion_started_at).getTime() : null;
        const MAX_BUFFER_MS = 48 * 60 * 60 * 1000;

        // Active countdown only with a real pending_completion_started_at.
        // Never invent multi-day "remaining" from created_at + 14d.
        let remainingMs = 0;
        let bufferStart;
        let bufferEndTime;
        if (isPendingCompletion && pendingStartedAt && Number.isFinite(pendingStartedAt)) {
            bufferStart = new Date(pendingStartedAt);
            bufferEndTime = pendingStartedAt + MAX_BUFFER_MS;
            remainingMs = Math.min(MAX_BUFFER_MS, Math.max(0, bufferEndTime - Date.now()));
        } else {
            bufferStart = new Date(createdTime + (14 * 24 * 60 * 60 * 1000) + (extraPaid * 24 * 60 * 60 * 1000));
            bufferEndTime = bufferStart.getTime() + MAX_BUFFER_MS;
            remainingMs = 0;
        }
        const remainingTotalMinutes = Math.floor(remainingMs / (60 * 1000));
        const remainingHours = Math.floor(remainingTotalMinutes / 60);
        const remainingMinutes = remainingTotalMinutes % 60;
        
        const consumedMs = Math.max(0, Date.now() - bufferStart.getTime());
        const consumedHours = consumedMs / (60 * 60 * 1000);
        const bufferFillPercent = isPendingCompletion && pendingStartedAt
            ? Math.min(100, Math.max(0, (consumedHours / 48) * 100))
            : 0;

        const isInSafetyBuffer = !isKickedSoft && (
            isPendingCompletion || (userTestingDay >= 15 && userTestingDay > 14 + extraPaid)
        );

        // Helper formatters
        const formatBufferTimeWithDayOfWeek = (dateVal) => {
            if (!dateVal || Number.isNaN(dateVal.getTime())) return '';
            const hours = String(dateVal.getHours()).padStart(2, '0');
            const minutes = String(dateVal.getMinutes()).padStart(2, '0');
            const timeStr = `${hours}:${minutes}`;
            
            const todayVal = parseLocalDateOnly(getLocalDate()) || new Date();
            const todayOnly = new Date(todayVal.getFullYear(), todayVal.getMonth(), todayVal.getDate());
            const targetDateOnly = new Date(dateVal.getFullYear(), dateVal.getMonth(), dateVal.getDate());
            const diffDays = Math.round((targetDateOnly.getTime() - todayOnly.getTime()) / (24 * 60 * 60 * 1000));
            
            if (diffDays === 0) {
                return lang === 'ru' ? `сегодня в ${timeStr}` : `today at ${timeStr}`;
            } else if (diffDays === 1) {
                return lang === 'ru' ? `завтра в ${timeStr}` : `tomorrow at ${timeStr}`;
            } else {
                const day = dateVal.getDate();
                const monthsRu = ['янв.', 'фев.', 'мар.', 'апр.', 'мая', 'июн.', 'июл.', 'авг.', 'сен.', 'окт.', 'ноя.', 'дек.'];
                const daysRu = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
                const monthsEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
                const daysEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
                
                if (lang === 'ru') {
                    return `${daysRu[dateVal.getDay()]}, ${day} ${monthsRu[dateVal.getMonth()]} в ${timeStr}`;
                } else {
                    return `${daysEn[dateVal.getDay()]}, ${day} ${monthsEn[dateVal.getMonth()]} at ${timeStr}`;
                }
            }
        };

        const formatArchiveDeadline = (dateVal) => {
            if (!dateVal || Number.isNaN(dateVal.getTime())) return '';
            const hours = String(dateVal.getHours()).padStart(2, '0');
            const minutes = String(dateVal.getMinutes()).padStart(2, '0');
            const timeStr = `${hours}:${minutes}`;
            
            const day = dateVal.getDate();
            const monthsRu = ['янв.', 'фев.', 'мар.', 'апр.', 'мая', 'июн.', 'июл.', 'авг.', 'сен.', 'окт.', 'ноя.', 'дек.'];
            const daysRu = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
            const monthsEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
            const daysEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
            
            const todayVal = parseLocalDateOnly(getLocalDate()) || new Date();
            const todayOnly = new Date(todayVal.getFullYear(), todayVal.getMonth(), todayVal.getDate());
            const targetDateOnly = new Date(dateVal.getFullYear(), dateVal.getMonth(), dateVal.getDate());
            const diffDays = Math.round((targetDateOnly.getTime() - todayOnly.getTime()) / (24 * 60 * 60 * 1000));
            
            let relativePrefix = '';
            if (diffDays === 0) {
                relativePrefix = lang === 'ru' ? 'сегодня' : 'today';
            } else if (diffDays === 1) {
                relativePrefix = lang === 'ru' ? 'завтра' : 'tomorrow';
            } else {
                relativePrefix = lang === 'ru' ? `через ${diffDays} дн.` : `in ${diffDays} days`;
            }
            
            if (lang === 'ru') {
                return `${relativePrefix} (${daysRu[dateVal.getDay()]}, ${day} ${monthsRu[dateVal.getMonth()]} в ${timeStr})`;
            } else {
                return `${relativePrefix} (${daysEn[dateVal.getDay()]}, ${day} ${monthsEn[dateVal.getMonth()]} at ${timeStr})`;
            }
        };

        const todayVal = parseLocalDateOnly(getLocalDate()) || new Date();
        const todayOnly = new Date(todayVal.getFullYear(), todayVal.getMonth(), todayVal.getDate());
        const bufferStartOnly = new Date(bufferStart.getFullYear(), bufferStart.getMonth(), bufferStart.getDate());
        const daysToBuffer = Math.max(0, Math.round((bufferStartOnly.getTime() - todayOnly.getTime()) / (24 * 60 * 60 * 1000)));

        const activationText = isInSafetyBuffer || daysToBuffer <= 0
            ? (lang === 'ru' ? 'Активирован' : 'Active')
            : formatBufferTimeWithDayOfWeek(bufferStart);

        const archiveDeadlineText = formatArchiveDeadline(new Date(bufferEndTime));

        // ── Unified project lifecycle: Testing → Extended Protection → Safety Buffer → Archive ──
        const hasProtection = extraPaid > 0;
        const lastPaidDay = 14 + extraPaid;

        let currentStage;
        if (isInSafetyBuffer) currentStage = 'buffer';
        else if (hasProtection && userTestingDay >= 15) currentStage = 'protection';
        else currentStage = 'testing';

        const stageOrder = hasProtection
            ? ['testing', 'protection', 'buffer', 'archive']
            : ['testing', 'buffer', 'archive'];
        const currentIndex = stageOrder.indexOf(currentStage);
        const stageState = (name) => {
            const idx = stageOrder.indexOf(name);
            if (idx < currentIndex) return 'done';
            if (idx === currentIndex) return 'active';
            return 'upcoming';
        };

        const stageMeta = {
            testing: { cls: 'stage-active', icon: '🧪', title: window.t('lifecycleTestingTitle', {}, lang) },
            protection: { cls: 'stage-protection', icon: '🛡', title: window.t('ppcTimelineExtra', {}, lang) },
            buffer: { cls: 'stage-buffer', icon: '⏳', title: window.t('ppcTimelinePending', {}, lang) },
            archive: { cls: 'stage-archive', icon: '🏁', title: window.t('ppcTimelineArchive', {}, lang) },
        };

        const hasLiveBufferCountdown = !!(isPendingCompletion && pendingStartedAt && Number.isFinite(pendingStartedAt));
        const bufferActiveStatus = hasLiveBufferCountdown
            ? ((remainingHours <= 0 && remainingMinutes <= 0)
                ? window.t('ppcBufferAwaitingArchiving', {}, lang)
                : (lang === 'ru' ? `${remainingHours}ч ${remainingMinutes}м` : `${remainingHours}h ${remainingMinutes}m`))
            : window.t('lifecycleBuffer48', {}, lang);

        const stageStatusText = (name) => {
            const st = stageState(name);
            if (name === 'testing') {
                return st === 'done'
                    ? window.t('lifecycleStatusDone', {}, lang)
                    : window.t('grantProgressText', { day: Math.min(userTestingDay, 14) }, lang);
            }
            if (name === 'protection') {
                if (st === 'done') return window.t('lifecycleStatusDone', {}, lang);
                if (st === 'active') return window.t('ppcDaysLeft', { count: Math.max(0, lastPaidDay - Math.max(14, userTestingDay)) }, lang);
                return window.t('lifecycleProtectionPaid', { count: extraPaid }, lang);
            }
            if (name === 'buffer') {
                if (st === 'done') return window.t('lifecycleStatusDone', {}, lang);
                if (st === 'active') return bufferActiveStatus;
                return window.t('lifecycleBuffer48', {}, lang);
            }
            return window.t('lifecycleArchiveAuto', {}, lang);
        };

        const bufferRemainingText = hasLiveBufferCountdown
            ? ((remainingHours <= 0 && remainingMinutes <= 0)
                ? window.t('ppcBufferAwaitingArchiving', {}, lang)
                : (lang === 'ru' ? `Осталось: ${remainingHours} ч. ${remainingMinutes} мин.` : `Remaining: ${remainingHours}h ${remainingMinutes}m`))
            : window.t('lifecycleBuffer48', {}, lang);
        const bufferProgressHtml = (isInSafetyBuffer && hasLiveBufferCountdown)
            ? '<div class="lifecycle-buffer-progress">' +
                '<div class="lifecycle-buffer-progress-head">' +
                    '<span>' + window.escapeHTML(lang === 'ru' ? 'Прогресс буфера' : 'Buffer progress') + '</span>' +
                    '<span class="lifecycle-buffer-progress-val">' + window.escapeHTML(bufferRemainingText) + '</span>' +
                '</div>' +
                '<div class="ppc-buffer-bar-container"><div class="ppc-buffer-bar-fill" style="width:' + bufferFillPercent + '%;"></div></div>' +
              '</div>'
            : '';
        const bufferDatesHtml =
            '<div class="lifecycle-meta-line">' + window.escapeHTML(lang === 'ru' ? `Активация: ${activationText}` : `Activation: ${activationText}`) + '</div>' +
            '<div class="lifecycle-meta-line">' + window.escapeHTML(lang === 'ru' ? `Завершение: ${archiveDeadlineText}` : `Completion: ${archiveDeadlineText}`) + '</div>';
        const bufferWarningHtml = '<div class="protection-warning-inset" style="margin-top:8px;">' +
            window.escapeHTML(lang === 'ru' ? '⚠️ Не удаляйте приложение! Держите его установленным для финализации.' : '⚠️ Do not uninstall the app! Keep it installed for finalization.') +
        '</div>';

        const protectionDayChips = (() => {
            let chips = '';
            for (let d = 15; d <= lastPaidDay; d++) {
                let s = 'upcoming';
                if (d < userTestingDay) s = 'done';
                else if (d === userTestingDay) s = 'current';
                chips += '<span class="lifecycle-day-chip ' + s + '">' + window.escapeHTML(window.t('lifecycleDayShort', { day: d }, lang)) + '</span>';
            }
            return '<div class="lifecycle-day-chips">' + chips + '</div>';
        })();

        const stageContentHtml = (name) => {
            if (name === 'testing') {
                return '<div class="grant-progress-container timeline-row-track is-primary lifecycle-testing-track">' + (progressData.baseSegmentsHtml || '') + '</div>';
            }
            if (name === 'protection') {
                return protectionDayChips +
                    '<div class="lifecycle-stage-desc">' + window.escapeHTML(window.t('lifecycleProtectionDesc', {}, lang)) + '</div>';
            }
            if (name === 'buffer') {
                let html = '<div class="lifecycle-stage-desc">' + window.escapeHTML(window.t('lifecycleBufferDesc', {}, lang)) + '</div>';
                if (stageState('buffer') === 'active') {
                    html += bufferProgressHtml + bufferDatesHtml + bufferWarningHtml;
                } else {
                    html += bufferDatesHtml;
                }
                return html;
            }
            return '<div class="lifecycle-stage-desc">' + window.escapeHTML(window.t('lifecycleArchiveDesc', {}, lang)) + '</div>';
        };

        const stagesHtml = stageOrder.map((name, i) => {
            const meta = stageMeta[name];
            const st = stageState(name);
            const nodeInner = st === 'done' ? '✓' : meta.icon;
            const isLast = i === stageOrder.length - 1;
            return '<div class="lifecycle-stage ' + meta.cls + ' is-' + st + (isLast ? ' is-last' : '') + '">' +
                '<div class="lifecycle-rail"><span class="lifecycle-node">' + nodeInner + '</span></div>' +
                '<div class="lifecycle-stage-content">' +
                    '<div class="lifecycle-stage-head">' +
                        '<span class="lifecycle-stage-title">' + window.escapeHTML(meta.title) + '</span>' +
                        '<span class="lifecycle-stage-status">' + window.escapeHTML(stageStatusText(name)) + '</span>' +
                    '</div>' +
                    stageContentHtml(name) +
                '</div>' +
            '</div>';
        }).join('');

        const rewardCardsHtml = (hasProtection && poolAmount > 0)
            ? '<div class="lifecycle-rewards">' +
                '<div class="lifecycle-rewards-title">✨ ' + window.escapeHTML(window.t('lifecycleRewardsHeader', {}, lang)) + '</div>' +
                '<div class="ppc-rewards-split-container">' +
                    '<div class="ppc-reward-split-card bust-pool">' +
                        '<span class="ppc-reward-split-emoji">💎</span>' +
                        '<div class="ppc-reward-split-info">' +
                            '<span class="ppc-reward-split-value notranslate">' + poolAmount + ' $BUST</span>' +
                            '<span class="ppc-reward-split-label">' + window.escapeHTML(window.t('ppcRewardSplitBustLabel', {}, lang)) + '</span>' +
                        '</div>' +
                    '</div>' +
                    '<div class="ppc-reward-split-card karma-boost">' +
                        '<span class="ppc-reward-split-emoji">' + (typeof window.karmaIconHtml === 'function' ? window.karmaIconHtml('karma-yin-icon--inline') : '☯️') + '</span>' +
                        '<div class="ppc-reward-split-info">' +
                            '<span class="ppc-reward-split-value notranslate">+0.1</span>' +
                            '<span class="ppc-reward-split-label">' + window.escapeHTML(window.t('ppcRewardSplitKarmaLabel', {}, lang)) + '</span>' +
                        '</div>' +
                    '</div>' +
                '</div>' +
                '<div class="ppc-reward-split-footer">' + window.escapeHTML(window.t('lifecycleRewardsSubtext', {}, lang)) + '</div>' +
              '</div>'
            : '';

        const summaryMeta = stageMeta[currentStage];
        const summaryStatus = stageStatusText(currentStage);
        let summaryHint;
        if (currentStage === 'buffer') {
            summaryHint = window.t('lifecycleSummaryNoCheckins', {}, lang);
        } else if (currentStage === 'protection') {
            summaryHint = poolAmount > 0
                ? '💎 ' + poolAmount + ' $BUST · ☯️ +0.1'
                : window.t('lifecycleSummaryOneTap', {}, lang);
        } else {
            summaryHint = hasProtection
                ? '🛡 ' + window.t('lifecycleProtectionPaid', { count: extraPaid }, lang)
                : window.t('lifecycleSummaryKeepApp', {}, lang);
        }

        const startOpen = currentStage === 'protection' || currentStage === 'buffer';

        return '<details class="protection-details-card lifecycle-card ' + summaryMeta.cls + '" id="protection-details-accordion"' + (startOpen ? ' open' : '') + '>' +
            '<summary class="protection-details-summary lifecycle-summary">' +
                '<div class="lifecycle-summary-main">' +
                    '<div class="lifecycle-summary-row">' +
                        '<span class="lifecycle-summary-badge ' + summaryMeta.cls + '">' + summaryMeta.icon + ' ' + window.escapeHTML(summaryMeta.title) + '</span>' +
                        '<span class="lifecycle-summary-status">' + window.escapeHTML(summaryStatus) + '</span>' +
                        (timelineMeta.isLastDay
                            ? '<button type="button" class="meta-chip sync-last-day-chip" onclick="showSyncLastDayNotice(event)">' + window.escapeHTML(window.t('syncLastDayChip', {}, lang)) + '</button>'
                            : '') +
                        '<span class="grant-dashboard-lost-arrow" aria-hidden="true">›</span>' +
                    '</div>' +
                    '<div class="lifecycle-summary-hint">' + window.escapeHTML(summaryHint) + '</div>' +
                '</div>' +
            '</summary>' +
            '<div class="protection-accordion-content lifecycle-body">' +
                '<div class="lifecycle-official-day">' + window.escapeHTML(window.t('syncOfficialDay', { day: currentGoogleDay }, lang)) + '</div>' +
                '<div class="lifecycle-track">' + stagesHtml + '</div>' +
                rewardCardsHtml +
                '<div class="lifecycle-lag-note">' + window.escapeHTML(window.t('syncLagNote', {}, lang)) + '</div>' +
            '</div>' +
        '</details>';
    })();

    const detailRunIterationChip = typeof buildRunIterationChip === 'function'
        ? buildRunIterationChip(test, 'meta-chip')
        : '';
    const progressFooterHtml = '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:13px;color:var(--hint-color);margin-top:10px;">' +
        '<span>' + window.escapeHTML(window.t('grantProgressText', { day: userTestingDay }, lang)) + '</span>' +
        detailRunIterationChip +
        (!timelineMeta.isSynced
            ? (progressData.remainingDays > 0
                ? '<span>' + window.escapeHTML(window.t('timelineApproxRemaining', { count: progressData.remainingDays }, lang)) + '</span>'
                : '<span>' + window.escapeHTML(window.t('timelineNoRemaining', {}, lang)) + '</span>')
            : '') +
        (!timelineMeta.isSynced && overtimeDays > 0
            ? '<button type="button" class="detail-overtime-banner detail-overtime-chip" onclick="showToast(\'' + escapeInlineJsString(window.t('overtimeChipToast', {}, lang)) + '\')">' + window.escapeHTML(window.t('detailOvertimeReward', {}, lang)) + '</button>'
            : '') +
    '</div>';
    const timelinePanelHtml = '<div class="grant-progress-panel" style="width: 100%; text-align: left;">' +
        progressData.html +
        progressFooterHtml +
    '</div>';

    var ownerNote = window.PaidAppSetup && PaidAppSetup.publicNote ? PaidAppSetup.publicNote(test) : (test.owner_comment_visible === false ? '' : String(test.instructions || '').trim());
    var instructionsHtml = '<div class="details-block"><div class="detail-section-title">' + window.t('devInfo', {}, lang) + '</div>' +
        '<div class="detail-instruction-body">' + (ownerNote ? escapeHtmlWithBreaks(ownerNote) : '—') + '</div></div>';

    var googleGroupHtml = '';
    var _groupUrl = test.google_group_url || '';
    if (_groupUrl) {
        googleGroupHtml = '<div class="details-block">' +
            '<div class="detail-section-title">' + window.t('detailGoogleGroup', {}, lang) + '</div>' +
            '<div style="display:flex;align-items:center;gap:8px;">' +
                '<div class="notranslate" style="flex:1;font-size:13px;color:var(--link-color);cursor:pointer;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;" onclick="tg.openLink(\'' + window.escapeInlineJsString(_groupUrl) + '\')">' + window.escapeHTML(_groupUrl) + '</div>' +
                '<button class="btn-icon" style="width:32px;height:32px;font-size:14px;border-radius:8px;flex-shrink:0;" onclick="event.stopPropagation();navigator.clipboard.writeText(\'' + window.escapeInlineJsString(_groupUrl) + '\');if(tg.HapticFeedback)tg.HapticFeedback.notificationOccurred(\'success\');showToast(\'' + escapeInlineJsString(window.t('detailGoogleGroupCopied', {}, lang)) + '\')">📋</button>' +
            '</div>' +
        '</div>';
    }
    var economicsHtml = '';
    // Show contract economics only for testers on this project via bounty/contract,
    // not for mutual/barter seats on hybrid (Combo) apps.
    var isContractTester = String(test.join_type || '').toLowerCase() === 'bounty';
    if (isContractTester && Number(test.bounty_per_tester || 0) > 0) {
        var perTester = Number(test.bounty_per_tester || 0);
        var dailyReward = perTester * 0.65 / 14;
        var holdBonus = perTester * 0.35;
        economicsHtml = '<div class="details-block">' +
            '<div class="detail-section-title">' + window.escapeHTML(window.t('contractEconomicsTitle', {}, lang)) + '</div>' +
            '<div style="font-size:13px; line-height:1.7; color: var(--text-color);">' +
                '<div>' + window.escapeHTML(window.t('contractDailyReward', { amount: formatUiAmount(dailyReward, 1) }, lang)) + '</div>' +
                '<div style="margin-top:6px;">' + window.escapeHTML(window.t('contractHoldBonus', { amount: formatUiAmount(holdBonus, 1) }, lang)) + '</div>' +
                '<div style="margin-top:6px; color: var(--hint-color);">' + window.escapeHTML(window.t('contractEarlyFinishNote', {}, lang)) + '</div>' +
            '</div>' +
        '</div>';
    }

    var playReviewRequestHtml = '';
    if (hasPlayReviewRequest) {
        var reviewStatusHtml = reviewRejected
            ? '<span class="meta-chip accent-red">❌ ' + window.escapeHTML(window.t('playReviewDetailsRejectedChip', {}, lang)) + '</span>'
            : (reviewConfirmed
                ? '<span class="meta-chip accent-green">✅ ' + window.escapeHTML(window.t('playReviewDetailsCompletedChip', {}, lang)) + '</span>'
                : (reviewPending
                    ? '<span class="meta-chip accent-yellow">⏳ ' + window.escapeHTML(window.t('playReviewDetailsPendingChip', {}, lang)) + '</span>'
                    : '<span class="meta-chip">⭐ ' + window.escapeHTML(window.t('playReviewDetailsNotSubmittedChip', {}, lang)) + '</span>'));
        var reviewRewardParts = [];
        if (reviewPlatformKarma > 0) {
            reviewRewardParts.push(window.escapeHTML(window.t('playReviewDetailsPlatformReward', { amount: formatAmountValue(reviewPlatformKarma, 1) }, lang)));
        }
        if (reviewOwnerBoostBust > 0 || reviewOwnerBoostKarma > 0) {
            reviewRewardParts.push(window.escapeHTML(window.t('playReviewDetailsOwnerReward', {
                bust: formatAmountValue(reviewOwnerBoostBust, 1),
                karma: formatAmountValue(reviewOwnerBoostKarma, 1),
            }, lang)));
        }
        var reviewActionHtml = '';
        if (!reviewConfirmed) {
            var reviewActionLabel = reviewPending
                ? ('⏳ ' + window.escapeHTML(window.t('playReviewDetailsPendingChip', {}, lang)))
                : (reviewRejected
                    ? (window.escapeHTML(lang === 'ru' ? 'Отправить повторно' : 'Resubmit'))
                    : window.escapeHTML(window.t('playReviewDetailsOpenBtn', {}, lang)));
            reviewActionHtml = '<button class="btn btn-secondary" style="width:100%; margin-top:10px; background-color: rgba(255,204,0,0.12); color: var(--text-color); border: 1px solid rgba(255,204,0,0.24);" onclick="openPlayReviewModal(' + Number(test.id) + ', event)">' +
                    reviewActionLabel +
                '</button>';
        }
        var reviewRewardHtml = reviewRewardParts.length
            ? '<div style="font-size:13px; line-height:1.55; color: var(--hint-color); margin-top: 8px;">' + reviewRewardParts.join('<br>') + '</div>'
            : '<div style="font-size:13px; line-height:1.55; color: var(--hint-color); margin-top: 8px;">' + window.escapeHTML(window.t(reviewPending || reviewConfirmed ? 'playReviewDetailsNoRewardYet' : 'playReviewDetailsStartHint', {}, lang)) + '</div>';
        playReviewRequestHtml = '<div class="details-block">' +
            '<div class="detail-section-title">⭐ ' + window.escapeHTML(window.t('playReviewDetailsTitle', {}, lang)) + '</div>' +
            '<div style="font-size:13px; line-height:1.65; color: var(--text-color); margin-top: 6px;">' + window.escapeHTML(window.t('playReviewDetailsText', {}, lang)) + '</div>' +
            '<div style="margin-top:8px; display:flex; gap:6px; flex-wrap:wrap;">' + reviewStatusHtml + '</div>' +
            reviewActionHtml +
            reviewRewardHtml +
        '</div>';
    }

    var rewardsByAppHtml = '';
    var checkinKarma = Number(rewardsSummary.checkin_karma || 0);
    var ownerKarmaTotal = Number(rewardsSummary.owner_karma_total || 0);
    var feedbackKarma = Number(rewardsSummary.feedback_karma || 0);
    var feedbackBust = Number(rewardsSummary.feedback_bust || 0);
    var totalKarma = Number(rewardsSummary.total_karma || 0);
    var totalBust = Number(rewardsSummary.total_bust || 0);
    var rewardsRows = [];
    var karmaMark = typeof window.karmaIconHtml === 'function' ? window.karmaIconHtml('karma-yin-icon--inline') : '☯️';
    if (checkinKarma > 0) {
        rewardsRows.push('<div class="dashboard-row"><span class="dashboard-label">' + window.escapeHTML(window.t('appRewardsCheckinKarma', {}, lang)) + '</span><span class="dashboard-label" style="font-weight:700;">+' + window.escapeHTML(formatAmountValue(checkinKarma, 1)) + ' ' + karmaMark + '</span></div>');
    }
    if (ownerKarmaTotal > 0) {
        rewardsRows.push('<div class="dashboard-row"><span class="dashboard-label">' + window.escapeHTML(window.t('appRewardsOwnerKarma', {}, lang)) + '</span><span class="dashboard-label" style="font-weight:700;">+' + window.escapeHTML(formatAmountValue(ownerKarmaTotal, 1)) + ' ' + karmaMark + '</span></div>');
    }
    if (feedbackKarma > 0 || feedbackBust > 0) {
        rewardsRows.push('<div class="dashboard-row"><span class="dashboard-label">' + window.escapeHTML(window.t('appRewardsFeedback', {}, lang)) + '</span><span class="dashboard-label notranslate" style="font-weight:700;">+' + window.escapeHTML(formatAmountValue(feedbackKarma, 1)) + ' ' + karmaMark + ' / +' + window.escapeHTML(formatAmountValue(feedbackBust, 1)) + ' $BUST</span></div>');
    }
    if (reviewOwnerBoostBust > 0 || reviewOwnerBoostKarma > 0) {
        rewardsRows.push('<div class="dashboard-row"><span class="dashboard-label">' + window.escapeHTML(window.t('appRewardsReviewBoost', {}, lang)) + '</span><span class="dashboard-label notranslate" style="font-weight:700;">+' + window.escapeHTML(formatAmountValue(reviewOwnerBoostKarma, 1)) + ' ' + karmaMark + ' / +' + window.escapeHTML(formatAmountValue(reviewOwnerBoostBust, 1)) + ' $BUST</span></div>');
    }
    if (reviewPlatformKarma > 0) {
        rewardsRows.push('<div class="dashboard-row"><span class="dashboard-label">' + window.escapeHTML(window.t('appRewardsReviewPlatform', {}, lang)) + '</span><span class="dashboard-label" style="font-weight:700;">+' + window.escapeHTML(formatAmountValue(reviewPlatformKarma, 1)) + ' ' + karmaMark + '</span></div>');
    }
    if (rewardsRows.length > 0) {
        rewardsByAppHtml = '<div class="details-block">' +
            '<div class="detail-section-title">🎁 ' + window.escapeHTML(window.t('appRewardsTitle', {}, lang)) + '</div>' +
            rewardsRows.join('') +
            '<div class="notranslate" style="margin-top:8px; font-size:13px; color:var(--hint-color);">' + window.escapeHTML(window.t('appRewardsTotals', { karma: formatAmountValue(totalKarma, 1), bust: formatAmountValue(totalBust, 1) }, lang)) + '</div>' +
        '</div>';
    }

    const grant = getGrantEstimateData(test);
    const currentSkips = Math.max(0, Number(grant.skips || 0));
    const skipIndicator = typeof buildGrantSkipDots === 'function'
        ? buildGrantSkipDots(currentSkips)
        : Array.from({ length: 3 }, function(_, index) {
            if (index === 0) return currentSkips > 0 ? '<span class="skip-dot used"></span>' : '<span class="skip-dot available"></span>';
            if (index === 1) return currentSkips > 1 ? '<span class="skip-dot used"></span>' : '<span class="skip-dot available"></span>';
            if (currentSkips === 3) return '<span class="skip-dot warning" title="3-й пропуск">⚠️</span>';
            if (currentSkips >= 4) return '<span class="skip-dot used"></span>';
            return '<span class="skip-dot available"></span>';
        }).join('');
    const perfectCardClass = currentSkips > 0 ? ' grant-reward-card-burned' : '';
    const perfectValueLabel = window.t('grantPerfectValue', { amount: formatBustAmount(50) }, lang);
    const perfectValue = currentSkips > 0 ? '<span class="grant-burned-text">' + window.escapeHTML(perfectValueLabel) + '</span>' : window.escapeHTML(perfectValueLabel);
    const perfectStatus = currentSkips > 0 ? window.t('grantCardBurned', {}, lang) : window.t('grantCardActive', {}, lang);
    let grantDashboardHtml = '';
    var mutualOfferButtonHtml = canProposeMutualFromTest(test)
        ? '<button class="btn" style="background:rgba(10,132,255,0.16);color:#63adff;border:1px solid rgba(10,132,255,0.32);" onclick="closeProjectDetailsModal(); createMutualOffer(' + Number(test.id || 0) + ', ' + Number(test.owner_id || 0) + ', event)">' + window.escapeHTML(window.t('proposeMutualBtn', {}, lang)) + '</button>'
        : '';

    if (grant.eligible) {
        grantDashboardHtml = '<div class="grant-dashboard-block">' +
            '<div class="grant-dashboard-header">' +
                '<div class="grant-dashboard-heading">' +
                    '<div class="grant-dashboard-title">' + window.escapeHTML(window.t('grantGoldTesterTitle', {}, lang)) + '</div>' +
                    '<div class="grant-dashboard-subtitle">' + window.escapeHTML(window.t('grantDashboardSubtitle', {}, lang)) + '</div>' +
                '</div>' +
                '<div class="grant-dashboard-total notranslate">' + window.escapeHTML(window.t('grantTotalEstimateValue', { amount: formatBustAmount(grant.total) }, lang)) + '</div>' +
            '</div>' +
            '<div class="grant-dashboard-skips-row">' +
                '<span class="grant-skip-text">' + window.escapeHTML(window.t('grantSkipsLabel', { used: currentSkips, max: 3 }, lang)) + '</span>' +
                '<span class="grant-dashboard-skips">' + skipIndicator + '</span>' +
            '</div>' +
            '<div class="grant-reward-grid">' +
                '<div class="grant-reward-card">' +
                    '<div class="grant-reward-label">' + window.escapeHTML(window.t('grantBaseLabel', {}, lang)) + '</div>' +
                    '<div class="grant-reward-value notranslate">' + window.escapeHTML(window.t('grantBaseValue', { amount: formatBustAmount(50) }, lang)) + '</div>' +
                    '<div class="grant-reward-status is-active">' + window.escapeHTML(window.t('grantCardActive', {}, lang)) + '</div>' +
                '</div>' +
                '<div class="grant-reward-card' + perfectCardClass + '">' +
                    '<div class="grant-reward-label">' + window.escapeHTML(window.t('grantPerfectLabel', {}, lang)) + '</div>' +
                    '<div class="grant-reward-value notranslate">' + perfectValue + '</div>' +
                    '<div class="grant-reward-status ' + (currentSkips > 0 ? 'is-burned' : 'is-active') + '">' + window.escapeHTML(perfectStatus) + '</div>' +
                '</div>' +
                '<div class="grant-reward-card">' +
                    '<div class="grant-reward-label">' + window.escapeHTML(window.t('grantKarmaBonusLabel', {}, lang)) + '</div>' +
                    '<div class="grant-reward-value notranslate">' + window.escapeHTML(window.t('grantKarmaValue', { amount: formatBustAmount(grant.karmaBonus) }, lang)) + '</div>' +
                    '<div class="grant-reward-status is-active">' + window.escapeHTML(window.t('grantCardActive', {}, lang)) + '</div>' +
                '</div>' +
            '</div>' +
        '</div>';
    } else {
        grantDashboardHtml = '<details class="grant-dashboard-block grant-dashboard-block-lost">' +
            '<summary class="grant-dashboard-lost-summary">' +
                '<span class="grant-dashboard-lost-icon">🏆</span>' +
                '<span class="grant-dashboard-lost-title">' + window.escapeHTML(window.t('grantGoldTesterTitle', {}, lang)) + '</span>' +
                '<span class="grant-dashboard-lost-arrow">›</span>' +
            '</summary>' +
            '<div class="grant-dashboard-lost-body">' +
                '<div class="grant-dashboard-subtitle">' + window.escapeHTML(window.t('grantLostLabel', {}, lang)) + '</div>' +
                '<div class="grant-dashboard-skips-row">' +
                    '<span class="grant-skip-text">' + window.escapeHTML(window.t('grantSkipsLabel', { used: currentSkips, max: 3 }, lang)) + '</span>' +
                    '<span class="grant-dashboard-skips">' + skipIndicator + '</span>' +
                '</div>' +
                '<div class="grant-reward-grid grant-reward-grid-lost">' +
                    '<div class="grant-reward-card grant-reward-card-burned"><div class="grant-reward-label">' + window.escapeHTML(window.t('grantBaseLabel', {}, lang)) + '</div><div class="grant-reward-value notranslate"><span class="grant-burned-text">' + window.escapeHTML(window.t('grantBaseValue', { amount: formatBustAmount(50) }, lang)) + '</span></div><div class="grant-reward-status is-burned">' + window.escapeHTML(window.t('grantCardBurned', {}, lang)) + '</div></div>' +
                    '<div class="grant-reward-card grant-reward-card-burned"><div class="grant-reward-label">' + window.escapeHTML(window.t('grantPerfectLabel', {}, lang)) + '</div><div class="grant-reward-value notranslate"><span class="grant-burned-text">' + window.escapeHTML(window.t('grantPerfectValue', { amount: formatBustAmount(50) }, lang)) + '</span></div><div class="grant-reward-status is-burned">' + window.escapeHTML(window.t('grantCardBurned', {}, lang)) + '</div></div>' +
                    '<div class="grant-reward-card grant-reward-card-burned"><div class="grant-reward-label">' + window.escapeHTML(window.t('grantKarmaBonusLabel', {}, lang)) + '</div><div class="grant-reward-value notranslate"><span class="grant-burned-text">' + window.escapeHTML(window.t('grantKarmaValue', { amount: formatBustAmount(grant.karmaBonus) }, lang)) + '</span></div><div class="grant-reward-status is-burned">' + window.escapeHTML(window.t('grantCardBurned', {}, lang)) + '</div></div>' +
                '</div>' +
            '</div>' +
        '</details>';
    }

    body.innerHTML =
        '<div class="detail-header">' +
            renderIcon(test.name || '', test.icon_url) +
            '<div class="card-info">' +
                '<div class="card-title notranslate">' + safeName + '</div>' +
                '<div class="card-subtitle notranslate">' + safePackage + '</div>' +
            '</div>' +
        '</div>' +

        grantDashboardHtml +

        (timelineMeta.isSynced
            ? ''
            : '<div class="details-block">' + timelinePanelHtml + '</div>') +

        syncHtml +

        '<div class="details-block detail-owner-block">' +
            '<div class="detail-section-title">' + window.t('detail_owner_label', {}, lang) + '</div>' +
            '<div class="detail-owner-row" style="display: flex; align-items: center; gap: 12px;">' +
                ownerAvatarHtml +
                '<div style="min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 2px;">' +
                    '<div id="detail-owner-name" class="detail-owner-name notranslate" style="font-weight: 700; font-size: 18px; color: #ffffff; line-height: 1.2; word-break: break-word;">' + window.escapeHTML(mainName) + '</div>' +
                    subNameHtml +
                    '<div id="detail-owner-status" class="detail-owner-status ' + ownerActivity.detailClass + '" style="cursor:pointer;" onclick="showOwnerLastSeenToast(\'' + escapeInlineJsString(test.last_owner_activity || '') + '\')">' +
                        window.escapeHTML(getOwnerDetailStatusText(test.last_owner_activity)) +
                    '</div>' +
                '</div>' +
                (ownerIdForProfile > 0 ? '<button type="button" class="bounty-app-dossier-btn" aria-label="' + window.escapeHTML(window.t('bountyAppOpenDossier', {}, lang)) + '" title="' + window.escapeHTML(window.t('bountyAppOpenDossier', {}, lang)) + '" onclick="event.stopPropagation(); closeProjectDetailsModal(); openTesterDossier(\'' + safeOwnerUsername + '\',' + ownerIdForProfile + ',' + Number(test.reciprocal_app_id || 0) + ')">' +
                    (typeof _bountyDossierIconSvg === 'function' ? _bountyDossierIconSvg() : '') + '</button>' : '') +
            '</div>' +
            buildOwnerDetailMetricsHtml(cachedOwnerProfile || {
                karma: ownerKarma,
                avg_handle_hours: (test.owner_avg_handle_hours != null ? test.owner_avg_handle_hours : test.avg_handle_hours),
            }, test) +
        '</div>' +

        googleGroupHtml +

        instructionsHtml +

        economicsHtml +

        playReviewRequestHtml +

        rewardsByAppHtml +

        '<div class="detail-actions">' +
            '<button class="btn" style="background:var(--button-color);color:var(--button-text-color);" onclick="closeProjectDetailsModal(); openTelegramProfile(\'' + safeOwnerUsername + '\')">' + window.t('detail_contact_btn', {}, lang) + '</button>' +
            mutualOfferButtonHtml +
            '<div style="display:flex;gap:8px;width:100%;">' +
            '<button class="btn" style="flex:1;background:rgba(142,142,147,0.18);color:var(--text-color);" onclick="closeProjectDetailsModal(); initiateProjectFeedback(' + test.id + ', { feedbackType: \'bug\' })">' + window.t('detail_report_bug_btn', {}, lang) + '</button>' +
            '<button class="btn" style="flex:1;background:rgba(142,142,147,0.18);color:var(--text-color);" onclick="closeProjectDetailsModal(); initiateProjectFeedback(' + test.id + ', { feedbackType: \'idea\' })">' + window.t('detail_suggest_idea_btn', {}, lang) + '</button>' +
            '</div>' +
            '<button class="btn" style="background:rgba(52,199,89,0.14);color:#34c759;" onclick="tg.openLink(\'https://play.google.com/store/apps/details?id=' + window.escapeHTML(test.package || '') + '\')">' + window.t('openGooglePlay', {}, lang) + '</button>' +
            (showIssueActionInDetails
                ? (isIssueBlocked
                    ? '<button class="btn" style="background:rgba(142,142,147,0.18);color:var(--hint-color);cursor:not-allowed;" disabled>' + getIssueAwaitingFixLabel(test) + '</button>'
                    : '<button class="btn" style="background:rgba(255,59,48,0.12);color:#ff6b63;border:1px solid rgba(255,59,48,0.35);" onclick="closeProjectDetailsModal(); openIssueReportModal(' + test.id + ')">' + window.t('reportIssueBtnLabel', {}, lang) + '</button>')
                : '') +
            (userTestingDay >= 15
                ? '<button class="btn" style="background:rgba(52,199,89,0.14);color:#34c759;" onclick="closeProjectDetailsModal(); openOvertimeModal(' + test.id + ')">' + window.t('finish_project', {}, lang) + '</button>'
                : (hasGuestOrigin
                    ? '<button class="btn" style="background:rgba(255,59,48,0.14);color:#ff4d4f;" onclick="openGuestLinkRemoveModalFromTest(' + test.id + ', event)">' + window.t('guestLinkRemoveBtn', {}, lang) + '</button>'
                    : '<button class="btn" style="background:rgba(255,59,48,0.14);color:#ff4d4f;" onclick="closeProjectDetailsModal(); openLeaveOrDropFromTest(' + test.id + ')">' + window.t('detail_leave_btn', {}, lang) + '</button>')) +
        '</div>';

    var modal = document.getElementById('project-details-modal');
    if (modal) {
        modal.dataset.appId = String(Number(test.id) || '');
        modal.classList.add('active');

        // Owner dossier: use session cache immediately; refresh network only when stale.
        const ownerId = Number(test.owner_id || 0);
        if (ownerId > 0 && !isOwnerDetailProfileFresh(ownerId)) {
            fetchOwnerDetailProfile(ownerId).then(function(profileData) {
                if (!profileData) return;
                applyOwnerProfileToOpenDetailsModal(profileData, test, ownerId);
            });
        }

        // Accordion & Overtime row synchronizer for days 1-14
        const accordion = document.getElementById('protection-details-accordion');
        const overtimeRow = document.querySelector('.timeline-row-overtime');
        if (accordion && overtimeRow) {
            // Initially sync visibility based on whether the accordion is open
            if (!accordion.open) {
                overtimeRow.style.display = 'none';
                overtimeRow.style.maxHeight = '0px';
                overtimeRow.style.opacity = '0';
            } else {
                overtimeRow.style.display = 'block';
                overtimeRow.style.maxHeight = '120px';
                overtimeRow.style.opacity = '1';
            }

            accordion.addEventListener('toggle', () => {
                if (accordion.open) {
                    overtimeRow.style.display = 'block';
                    overtimeRow.style.maxHeight = '0px';
                    overtimeRow.style.opacity = '0';
                    overtimeRow.style.overflow = 'hidden';
                    overtimeRow.style.transition = 'max-height 0.25s ease, opacity 0.25s ease';
                    // trigger reflow
                    overtimeRow.offsetHeight;
                    overtimeRow.style.maxHeight = '120px';
                    overtimeRow.style.opacity = '1';
                } else {
                    overtimeRow.style.transition = 'max-height 0.25s ease, opacity 0.25s ease';
                    overtimeRow.style.maxHeight = '0px';
                    overtimeRow.style.opacity = '0';
                    setTimeout(() => {
                        if (!accordion.open) {
                            overtimeRow.style.display = 'none';
                        }
                    }, 250);
                }
            });
        } else if (overtimeRow) {
            // If day 15+, keep overtime row fully visible
            overtimeRow.style.display = 'block';
            overtimeRow.style.maxHeight = '';
            overtimeRow.style.opacity = '';
        }
    }
}

function closeProjectDetailsModal(event) {
    if (event && event.target !== event.currentTarget) return;
    var modal = document.getElementById('project-details-modal');
    if (modal) {
        modal.dataset.appId = '';
        modal.classList.remove('active');
    }
}

// --- Collapsible Cards & Kebab Dropdowns Helper Functions ---
function toggleProjectCard(projectId, event) {
    if (event) {
        event.stopPropagation();
    }
    const card = document.getElementById('project-card-' + projectId);
    if (!card) return;
    const isCollapsed = card.classList.contains('card-collapsed');
    
    // Find the expand bar chevron inside this card
    const chevron = card.querySelector('.card-expand-chevron');
    
    if (isCollapsed) {
        card.classList.remove('card-collapsed');
        localStorage.setItem('project_card_collapsed_' + projectId, 'false');
        if (chevron) chevron.classList.remove('is-collapsed');
        if (typeof card._hydrateLiveTeam === 'function') card._hydrateLiveTeam();
    } else {
        card.classList.add('card-collapsed');
        if (card.classList.contains('lws-card')) window.LiveProjectWorkspace.open(projectId, '');
        else window.LiveCampaigns?.collapse(card);
        localStorage.setItem('project_card_collapsed_' + projectId, 'true');
        if (chevron) chevron.classList.add('is-collapsed');
    }
    if (card.classList.contains('lws-card')) {
        window.LiveProjectMetrics?.repaint?.(projectId);
        window.LiveProjectWorkspace.sync(card);
    }
    if (window.tg && window.tg.HapticFeedback) window.tg.HapticFeedback.impactOccurred('light');
}

function toggleProjectTestersList(projectId, event) {
    if (event) {
        event.stopPropagation();
    }
    const card = document.getElementById('project-card-' + projectId);
    if (!card) return;
    const isCollapsed = card.classList.contains('card-testers-collapsed');
    const chevron = card.querySelector('.pc-alltesters__chev');
    if (isCollapsed) {
        card.classList.remove('card-testers-collapsed');
        localStorage.setItem('project_testers_collapsed_' + projectId, 'false');
        if (chevron) chevron.classList.add('is-open');
    } else {
        card.classList.add('card-testers-collapsed');
        localStorage.setItem('project_testers_collapsed_' + projectId, 'true');
        if (chevron) chevron.classList.remove('is-open');
    }
    if (window.tg && window.tg.HapticFeedback) window.tg.HapticFeedback.impactOccurred('light');
}

/**
 * Explains the whole project lifecycle: main test → paid extension → safety
 * buffer → archive. Rendered as a timeline so the owner can see where the
 * project currently stands instead of reading a wall of text.
 */
function openProjectLifecycleModal(projectId, event) {
    if (event) {
        event.stopPropagation();
    }
    const project = (myProjects || []).find((item) => Number(item.id) === Number(projectId));
    const modal = document.getElementById('project-lifecycle-modal');
    const titleEl = document.getElementById('project-lifecycle-title');
    const bodyEl = document.getElementById('project-lifecycle-body');
    const actionBtn = document.getElementById('project-lifecycle-action');
    const actionDescEl = document.getElementById('project-lifecycle-action-desc');
    const extraEl = document.getElementById('project-lifecycle-extra');
    if (!modal || !titleEl || !bodyEl || !actionBtn || !project) return;

    const platformDay = typeof getProjectPlatformDay === 'function' ? getProjectPlatformDay(project) : 0;
    const hasSync = _isProjectSyncedSafe(project);
    const currentDay = hasSync && typeof getProjectCurrentGoogleDay === 'function'
        ? getProjectCurrentGoogleDay(project, platformDay)
        : platformDay;
    const extraPaidDays = Number(project.paid_protection_days || project.purchased_protection_days || 0);
    const isPending = String(project.status || '').toLowerCase() === 'pending_completion';
    const bufferHoursLeft = isPending
        ? Math.min(48, Math.max(0, 48 - Number(project.consumed_pending_hours || 0)))
        : 0;
    const consumedBufferHours = isPending ? Number(project.consumed_pending_hours || 0) : 0;
    const bufferDaysElapsed = Math.min(2, Math.floor(consumedBufferHours / 24));

    const trackTotalDays = hasSync ? 14 : (14 + extraPaidDays);
    const trackCurrentDay = hasSync
        ? (isPending ? Math.min(16, 14 + bufferDaysElapsed) : Math.min(14, Math.max(1, currentDay)))
        : Math.min(trackTotalDays, Math.max(1, platformDay));

    const verifiedMeta = typeof getProjectVerifiedTestersMeta === 'function'
        ? getProjectVerifiedTestersMeta(project)
        : { verifiedCount: 0, estimatedGoogleDay: 0, twelveVerifiedAt: null };
    const estimatedGoogleDay = Number(verifiedMeta.estimatedGoogleDay || 0);
    const verifiedCount = Number(verifiedMeta.verifiedCount || 0);
    const hubDay = Math.max(1, Number(platformDay || 1));
    const googleGap = estimatedGoogleDay > 0 ? Math.max(0, hubDay - estimatedGoogleDay) : null;

    const esc = window.escapeHTML;
    const tr = (key, params) => window.t(key, params || {}, lang);

    let stage = 'main';
    if (isPending) stage = 'buffer';
    else if (extraPaidDays > 0 && platformDay > 14) stage = 'extended';
    else if (hasSync && googleGap > 0) stage = 'sync';

    const dots = [];
    for (let day = 1; day <= trackTotalDays; day += 1) {
        let cls = 'pc-lc-dot';
        const isDone = isPending ? true : (day <= trackCurrentDay);
        const isCurrent = !isPending && (day === trackCurrentDay);
        if (isDone) cls += ' is-done';
        if (isCurrent) cls += ' is-current';
        if (!hasSync && day > 14) cls += ' is-paid';
        dots.push(`<span class="${cls}"></span>`);
    }

    let gapTone = 'wait';
    let gapTitle = tr('pcLcGapWaitTitle');
    let gapShort = tr('pcLcGapWaitShort', { count: Math.max(0, 12 - verifiedCount) });
    if (estimatedGoogleDay > 0 && googleGap === 0) {
        gapTone = 'ok';
        gapTitle = tr('pcLcGapAlignedTitle');
        gapShort = tr('pcLcGapAlignedShort');
    } else if (googleGap === 1) {
        gapTone = 'ok';
        gapTitle = tr('pcLcGapSafeTitle');
        gapShort = tr('pcLcGapSafeShort');
    } else if (googleGap === 2) {
        gapTone = 'warn';
        gapTitle = tr('pcLcGapWarnTitle');
        gapShort = tr('pcLcGapWarnShort');
    } else if (googleGap >= 3) {
        gapTone = 'crit';
        gapTitle = tr('pcLcGapCritTitle');
        gapShort = tr('pcLcGapCritShort');
    }

    titleEl.textContent = tr('pcLifecycleTitle');

    // Default sub-tab inside the twin capsule: sync or extended
    const defaultSub = (extraPaidDays > 0 && platformDay > 14) ? 'extended' : 'sync';

    // Track label formatting: shows main days + 48h buffer clearly
    const bufferWord = tr('pcBufferWord') || 'буфер';
    const displayDay = hasSync
        ? (isPending && trackCurrentDay > 14 ? trackCurrentDay : Math.min(14, trackCurrentDay))
        : Math.min(trackTotalDays, platformDay);
    const trackDaysValue = `${tr('pcLifecycleMainMeta', { day: displayDay, total: trackTotalDays })} + 48ч ${bufferWord}`;

    const legendPaidHtml = (!hasSync && extraPaidDays > 0)
        ? `<span><i class="pc-lc-key is-paid"></i>${esc(tr('pcLifecycleLegendPaid'))}</span>`
        : (extraPaidDays > 0 ? `<span><i class="pc-lc-key is-paid"></i>🛡 +${extraPaidDays} ${lang === 'en' ? 'days' : 'дн.'}</span>` : '');

    const totalDaysNum = Math.max(1, Number(platformDay || 1));
    const totalDaysLabel = lang === 'en' ? 'total days' : 'дней всего';

    // Step 2a chips based on requirements:
    // when verifiedCount >= 12:
    //   if hasSync:
    //     ✅ "Синхронизация установлена" + 🛡️ "Проект в безопасности"
    //   if !hasSync:
    //     ⚠️ "Требуется синхронизация"
    // when verifiedCount < 12:
    //   👥 "Набор: ещё {count} тест."
    // and if googleGap > 0:
    //   ⏱️ "Расхождение {count} дн."
    let syncChipsHtml = '';
    if (verifiedCount >= 12) {
        if (hasSync) {
            syncChipsHtml = `
                <span class="pc-lc-chip pc-lc-chip--ok">✅ ${esc(tr('pcLifecycleSyncEstablishedChip'))}</span>
                <span class="pc-lc-chip pc-lc-chip--safe">🛡️ ${esc(tr('pcLifecycleSyncSafeNote'))}</span>
            `;
        } else {
            syncChipsHtml = `
                <span class="pc-lc-chip pc-lc-chip--warn">⚠️ ${esc(tr('pcLifecycleSyncRequiredChip'))}</span>
            `;
        }
    } else {
        syncChipsHtml = `
            <span class="pc-lc-chip pc-lc-chip--recruit">👥 ${esc(tr('pcLifecycleSyncRecruitChip', { count: 12 - verifiedCount }))}</span>
        `;
    }
    if (googleGap != null && googleGap > 0) {
        syncChipsHtml += `
            <span class="pc-lc-chip pc-lc-chip--gap">⏱️ ${esc(tr('pcLcGapDays', { count: googleGap }))}</span>
        `;
    }

    const step1Meta = `${hasSync ? Math.min(14, currentDay) : Math.min(14, platformDay)}/14`;

    bodyEl.innerHTML = `
        <p class="pc-lc-intro">${esc(tr('pcLifecycleIntro'))}</p>
        <div class="pc-lc-track" role="img" aria-label="${esc(trackDaysValue)}">
            <div class="pc-lc-track__head">
                <span class="pc-lc-track__label">${esc(tr('pcLifecycleTrackLabel'))}</span>
                <span class="pc-lc-track__value">${esc(trackDaysValue)}</span>
            </div>
            <div class="pc-lc-dots">
                ${dots.join('')}
                <span class="pc-lc-buffer-cap ${isPending ? 'is-active' : ''}" aria-label="${esc(tr('pcLifecycleBufferTitle'))}"></span>
            </div>
            <div class="pc-lc-track-bottom">
                <div class="pc-lc-legend">
                    <span><i class="pc-lc-key is-done"></i>${esc(tr('pcLifecycleLegendDone'))}</span>
                    ${legendPaidHtml}
                    <span><i class="pc-lc-key"></i>${esc(tr('pcLifecycleLegendLeft'))}</span>
                    <span><i class="pc-lc-key is-buffer"></i>${esc(tr('pcLifecycleLegendBuffer'))}</span>
                </div>
                <div class="pc-lc-track-total" title="${esc(lang === 'en' ? 'Actual days on platform' : 'Фактически дней на платформе')}">
                    <span class="pc-lc-track-total__value">${totalDaysNum}</span>
                    <span class="pc-lc-track-total__label">${totalDaysLabel}</span>
                </div>
            </div>
        </div>
        <ol class="pc-lc-steps">
            <!-- Stage 1: Main Test -->
            <li class="pc-lc-step stage-main ${stage === 'main' ? 'is-active' : (currentDay > 14 ? 'is-past' : 'is-future')}" data-lc-step="main">
                <span class="pc-lc-step__glyph" aria-hidden="true">🧪</span>
                <div class="pc-lc-step__body">
                    <div class="pc-lc-step__head">
                        <span class="pc-lc-step__title">${esc(tr('pcLifecycleMainTitle'))}</span>
                        <span class="pc-lc-step__meta">${esc(step1Meta)}</span>
                    </div>
                    <p class="pc-lc-step__desc">${esc(tr('pcLifecycleMainDesc'))}</p>
                </div>
            </li>

            <!-- Stage 2: Twin Capsule (2a Google Play Sync & 2b Testing Extension) -->
            <li class="pc-lc-step pc-lc-step--dual stage-sync-extend ${stage === 'sync' || stage === 'extended' ? 'is-active' : (stage === 'main' ? '' : 'is-future')}" data-lc-step="sync-extend">
                <div class="pc-lc-glyph-capsule" role="tablist" aria-label="${esc(tr('pcLifecycleSyncStageBadge'))}">
                    <button type="button" class="pc-lc-capsule-btn pc-lc-capsule-btn--top ${defaultSub === 'sync' ? 'is-selected' : ''}" data-sub="sync" onclick="switchLifecycleSubStep(this, 'sync', event)" title="${esc(tr('pcLifecycleSyncStageTitle'))}">
                        🔄
                    </button>
                    <span class="pc-lc-capsule-div" aria-hidden="true"></span>
                    <button type="button" class="pc-lc-capsule-btn pc-lc-capsule-btn--bottom ${defaultSub === 'extended' ? 'is-selected' : ''}" data-sub="extended" onclick="switchLifecycleSubStep(this, 'extended', event)" title="${esc(tr('pcLifecycleExtendedTitle'))}">
                        🛡
                    </button>
                </div>
                <div class="pc-lc-step__body">
                    <!-- Sub-view 2a: Google Play Sync -->
                    <div class="pc-lc-subview pc-lc-subview--sync ${defaultSub === 'sync' ? 'is-active' : ''}">
                        <div class="pc-lc-step__head">
                            <span class="pc-lc-step__title">${esc(tr('pcLifecycleSyncStageTitle'))}</span>
                            <span class="pc-lc-step__meta">${verifiedCount}/12</span>
                        </div>
                        <div class="pc-lc-step__body-detail">
                            <div class="pc-lc-step__chips">
                                ${syncChipsHtml}
                            </div>
                            <p class="pc-lc-step__desc">${esc(gapShort)}</p>
                            <p class="pc-lc-gap__hint">${esc(tr('pcLcGapSpeedHint'))}</p>
                        </div>
                    </div>

                    <!-- Sub-view 2b: Testing Extension -->
                    <div class="pc-lc-subview pc-lc-subview--extended ${defaultSub === 'extended' ? 'is-active' : ''}">
                        <div class="pc-lc-step__head">
                            <span class="pc-lc-step__title">${esc(tr('pcLifecycleExtendedTitle'))}</span>
                            <span class="pc-lc-step__meta">${extraPaidDays > 0
                                ? esc(tr('pcLifecycleExtendedMetaPaid', { days: extraPaidDays }))
                                : esc(tr('pcLifecycleExtendedMetaEmpty'))}</span>
                        </div>
                        <div class="pc-lc-step__body-detail">
                            ${extraPaidDays > 0
                                ? `<div class="pc-lc-step__chips">${Array.from({ length: extraPaidDays }, (_, i) => `<span class="pc-lc-chip">${esc(tr('pcLifecycleDayChip', { day: 15 + i }))}</span>`).join('')}</div>`
                                : ''}
                            <p class="pc-lc-step__desc">${esc(tr('pcLifecycleExtendedDesc'))}</p>
                        </div>
                    </div>
                </div>
            </li>

            <!-- Stage 3: Buffer -->
            <li class="pc-lc-step stage-buffer ${stage === 'buffer' ? 'is-active' : (isPending ? 'is-active' : 'is-future')}" data-lc-step="buffer">
                <span class="pc-lc-step__glyph" aria-hidden="true">⏳</span>
                <div class="pc-lc-step__body">
                    <div class="pc-lc-step__head">
                        <span class="pc-lc-step__title">${esc(tr('pcLifecycleBufferTitle'))}</span>
                        <span class="pc-lc-step__meta">${bufferHoursLeft > 0 ? esc(tr('pcBufferHoursShort', { hours: bufferHoursLeft })) : '48ч'}</span>
                    </div>
                    <p class="pc-lc-step__desc">${esc(tr('pcLifecycleBufferDesc'))}</p>
                </div>
            </li>

            <!-- Stage 4: Archive -->
            <li class="pc-lc-step stage-archive is-future" data-lc-step="archive">
                <span class="pc-lc-step__glyph" aria-hidden="true">🏁</span>
                <div class="pc-lc-step__body">
                    <div class="pc-lc-step__head">
                        <span class="pc-lc-step__title">${esc(tr('pcLifecycleArchiveTitle'))}</span>
                        <span class="pc-lc-step__meta">${esc(tr('pcLifecycleArchiveMeta'))}</span>
                    </div>
                    <p class="pc-lc-step__desc">${esc(tr('pcLifecycleArchiveDesc'))}</p>
                </div>
            </li>

            <!-- Stage 5: Restart -->
            <li class="pc-lc-step stage-restart is-future" data-lc-step="restart">
                <span class="pc-lc-step__glyph" aria-hidden="true">🔁</span>
                <div class="pc-lc-step__body">
                    <div class="pc-lc-step__head">
                        <span class="pc-lc-step__title">${esc(tr('pcLifecycleRestartTitle'))}</span>
                        <span class="pc-lc-step__meta">${esc(tr('pcLifecycleRestartMeta'))}</span>
                    </div>
                    <p class="pc-lc-step__desc">${esc(tr('pcLifecycleRestartDesc'))}</p>
                </div>
            </li>
        </ol>
    `;

    if (extraEl) {
        extraEl.innerHTML = '';
    }

    actionBtn.innerHTML = `
        <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" style="margin-right: 6px; vertical-align: -2px;"><path d="M12 4V1L8 5l4 4V6c3.31 0 6 2.69 6 6 0 1.01-.25 1.97-.7 2.8l1.46 1.46C19.54 15.03 20 13.57 20 12c0-4.42-3.58-8-8-8zm0 14c-3.31 0-6-2.69-6-6 0-1.01.25-1.97.7-2.8L5.24 7.74C4.46 8.97 4 10.43 4 12c0 4.42 3.58 8 8 8v3l4-4-4-4v3z"/></svg>
        ${hasSync ? esc(tr('pcLifecycleActionSynced')) : esc(tr('pcLifecycleActionUnsynced'))}
    `;
    if (actionDescEl) {
        actionDescEl.textContent = hasSync ? tr('pcLifecycleSyncedNote') : tr('pcLifecycleUnsyncedNote');
    }
    actionBtn.onclick = function (clickEvent) {
        clickEvent.stopPropagation();
        closeProjectLifecycleModal();
        openProtectionCenter(projectId);
    };
    modal.dataset.projectId = String(projectId);
    modal.classList.add('active');
    if (window.tg && window.tg.HapticFeedback) window.tg.HapticFeedback.impactOccurred('light');
}

function switchLifecycleSubStep(btn, sub, event) {
    if (event) event.stopPropagation();
    var step = btn.closest ? btn.closest('.pc-lc-step') : null;
    if (!step) return;

    var buttons = step.querySelectorAll('.pc-lc-capsule-btn');
    buttons.forEach(function (b) {
        b.classList.toggle('is-selected', b === btn || b.dataset.sub === sub);
    });

    var subviews = step.querySelectorAll('.pc-lc-subview');
    subviews.forEach(function (sv) {
        sv.classList.toggle('is-active', sv.classList.contains('pc-lc-subview--' + sub));
    });

    if (window.tg && window.tg.HapticFeedback) window.tg.HapticFeedback.selectionChanged();
}
window.switchLifecycleSubStep = switchLifecycleSubStep;

function toggleProjectLifecycleStep(element) {
    if (!element) return;
    var step = element.closest ? element.closest('.pc-lc-step') : null;
    if (!step) return;
    var willOpen = !step.classList.contains('is-open');
    step.classList.toggle('is-open', willOpen);
    if (window.tg && window.tg.HapticFeedback) window.tg.HapticFeedback.selectionChanged();
}
window.toggleProjectLifecycleStep = toggleProjectLifecycleStep;

function closeProjectLifecycleModal(event) {
    if (event && event.target !== event.currentTarget) return;
    const modal = document.getElementById('project-lifecycle-modal');
    if (modal) {
        modal.classList.remove('active');
        modal.dataset.projectId = '';
    }
}

function openDailyProgressDetailsModal(projectId, event) {
    if (event) event.stopPropagation();
    if (window.tg && window.tg.HapticFeedback) {
        window.tg.HapticFeedback.impactOccurred('light');
    }
    const project = (myProjects || []).find(item => Number(item.id) === Number(projectId))
        || (typeof archivedProjects !== 'undefined' && (archivedProjects || []).find(item => Number(item.id || item.app_id) === Number(projectId)));
    const modal = document.getElementById('daily-progress-modal');
    const titleEl = document.getElementById('daily-progress-modal-title');
    const bodyEl = document.getElementById('daily-progress-modal-body');
    const actionsEl = document.getElementById('daily-progress-modal-actions');
    if (!modal || !titleEl || !bodyEl || !actionsEl || !project) return;

    const meta = getProjectDailyProgressMeta(project);
    const totalTesters = meta.totalTesters;

    const uiLang = typeof lang !== 'undefined' ? lang : 'ru';
    const tr = (k, p, def) => (typeof window.t === 'function' ? window.t(k, p || {}, uiLang) : (def || k));

    titleEl.textContent = tr('dprModalTitle', {}, 'Активность и рекомендации');

    const modalRingHtml = typeof buildProjectDailyProgressRingHtml === 'function'
        ? buildProjectDailyProgressRingHtml(project, { interactive: false })
        : '';

    const recommended = Math.max(0, 20 - totalTesters);
    const recommendHtml = recommended > 0
        ? `<div class="dp-sheet__metrics-compact">
                <div class="dp-sheet__metric-item">
                    <span class="dp-sheet__metric-k">${tr('dprModalDeficitRecommend', { recommended: recommended })}</span>
                </div>
            </div>`
        : '';
    const hintsHtml = `
                <div class="dp-sheet__hints">
                    <div class="dp-sheet__hint dp-sheet__hint--danger">
                        <strong class="dp-sheet__hint-title">${tr('dprHintFloorTitle')}</strong>
                        <p class="dp-sheet__hint-text">${tr('dprHintFloor')}</p>
                    </div>
                    <div class="dp-sheet__hint dp-sheet__hint--team">
                        <strong class="dp-sheet__hint-title">${tr('dprHintTeamTitle')}</strong>
                        <p class="dp-sheet__hint-text">${tr('dprHintTeam')}</p>
                    </div>
                    <div class="dp-sheet__hint dp-sheet__hint--update">
                        <strong class="dp-sheet__hint-title">${tr('dprHintUpdatesTitle')}</strong>
                        <p class="dp-sheet__hint-text">${tr('dprHintUpdates')}</p>
                    </div>
                </div>`;

    bodyEl.innerHTML = `
            <div class="dp-sheet__card">
                <section id="daily-activity-history" class="daily-activity-history">
                  <div class="dp-sheet__ring-hero">
                    ${modalRingHtml}
                  </div>
                </section>
                ${recommendHtml}
                ${hintsHtml}
            </div>
        `;
    if (totalTesters < 12) {
        actionsEl.innerHTML = `
            <button type="button" class="btn btn-secondary" onclick="closeDailyProgressDetailsModal()">${tr('pcLifecycleCloseBtn', {}, 'Закрыть')}</button>
            <button type="button" class="btn btn-primary" onclick="closeDailyProgressDetailsModal(); openAttractTestersSheet(${project.id});">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block; vertical-align:text-bottom; margin-right:6px;"><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/></svg>
                ${tr('attractTestersBtn', {}, 'Привлечь тестеров')}
            </button>
        `;
    } else {
        actionsEl.innerHTML = `
            <button type="button" class="btn btn-primary" style="width: 100%;" onclick="closeDailyProgressDetailsModal()">${tr('pcLifecycleCloseBtn', {}, 'Понятно')}</button>
        `;
    }

    modal.classList.add('active');
    if (window.ProjectActivityHistory) window.ProjectActivityHistory.open(project, document.getElementById('daily-activity-history'));
    if (typeof syncTelegramBackButton === 'function') syncTelegramBackButton();
}

function closeDailyProgressDetailsModal(event) {
    if (event && event.target && event.target !== document.getElementById('daily-progress-modal') && !event.target.classList.contains('modal-overlay')) {
        return;
    }
    const modal = document.getElementById('daily-progress-modal');
    if (modal) modal.classList.remove('active');
    if (window.ProjectActivityHistory) window.ProjectActivityHistory.close();
    if (typeof syncTelegramBackButton === 'function') syncTelegramBackButton();
}

window.openDailyProgressDetailsModal = openDailyProgressDetailsModal;
window.closeDailyProgressDetailsModal = closeDailyProgressDetailsModal;

function toggleProjectSettingsDrawer(projectId, event) {
    if (event) {
        event.stopPropagation();
        event.preventDefault();
    }
    const drawer = document.getElementById('settings-drawer-' + projectId);
    if (!drawer) return;
    const isActive = drawer.classList.contains('active');
    
    // Close all settings drawers first
    document.querySelectorAll('.project-settings-drawer').forEach((el) => {
        el.classList.remove('active');
    });
    
    if (!isActive) {
        drawer.classList.add('active');
        if (drawer.querySelector('[data-mtp-open]') && window.LiveTopic) LiveTopic.loadBadge(projectId);
        if (drawer.querySelector('[data-pf-route]') && window.ProjectFeedback) ProjectFeedback.fetchSettings(projectId).catch(function(){});
        if (window.tg && window.tg.HapticFeedback) window.tg.HapticFeedback.impactOccurred('light');
        setTimeout(() => {
            document.addEventListener('click', closeAllDrawersOnOutsideClick);
        }, 0);
    } else {
        document.removeEventListener('click', closeAllDrawersOnOutsideClick);
    }
}

function closeAllSettingsDrawers() {
    document.querySelectorAll('.project-settings-drawer').forEach((el) => {
        el.classList.remove('active');
    });
    document.removeEventListener('click', closeAllDrawersOnOutsideClick);
}

function closeAllDrawersOnOutsideClick(event) {
    if (!event.target.closest('.project-settings-drawer') && !event.target.closest('.project-icon-btn') && !event.target.closest('.card-header')) {
        closeAllSettingsDrawers();
    }
}

async function toggleProjectVisibility(projectId, isChecked) {
    if (window.tg && window.tg.HapticFeedback) window.tg.HapticFeedback.impactOccurred('light');
    const mode = isChecked ? 'public' : 'hidden_manual';
    try {
        if (typeof window.setProjectVisibilityMode === 'function') {
            const result = await window.setProjectVisibilityMode(projectId, mode);
            if (result) {
                showToast(window.t('visibilityModeSaved', {}, lang));
                
                // Update project visibility indicator badge overlay on avatar
                const card = document.getElementById('project-card-' + projectId);
                if (card) {
                    const overlay = card.querySelector('.project-visibility-badge-overlay');
                    if (overlay) {
                        const project = myProjects.find(p => p.id === projectId);
                        if (project) {
                            project.is_visible = isChecked;
                            const meta = getProjectVisibilityMeta(project);
                            overlay.className = 'project-visibility-badge-overlay ' + meta.mode;
                            overlay.textContent = meta.buttonIcon;
                            
                            // Dim or undim the card
                            if (isChecked) {
                                card.classList.remove('card-inactive');
                            } else {
                                card.classList.add('card-inactive');
                            }
                        }
                    }
                }
            }
        }
    } catch (e) {
        console.error(e);
        showToast('Error toggling visibility');
    }
}

function getMutualCatalogCandidateCount() {
    var seeking = (typeof mutualSeeking !== 'undefined' && Array.isArray(mutualSeeking)) ? mutualSeeking : null;
    if (seeking && (seeking.length > 0 || window._marketLoadedOnce)) {
        return seeking.length;
    }
    try {
        var cached = typeof getMarketCache === 'function' ? getMarketCache() : null;
        var cachedSeeking = cached && cached.mutual && Array.isArray(cached.mutual.seeking)
            ? cached.mutual.seeking
            : [];
        if (cachedSeeking.length > 0) return cachedSeeking.length;
    } catch (error) {}
    return seeking ? seeking.length : 0;
}

function _syncAttractCatalogAvailableBadge() {
    var badge = document.getElementById('attract-catalog-available-badge');
    if (!badge) return;
    badge.textContent = window.t('badgeAvailable', { count: getMutualCatalogCandidateCount() }, lang);
}

function getGuestProjectsCount() {
    if (typeof _externalCounts !== 'undefined' && _externalCounts && typeof _externalCounts.guest_projects_count !== 'undefined') {
        return Math.max(0, Number(_externalCounts.guest_projects_count));
    }
    return 0;
}

function getLeadsRadarCount() {
    var candidates = [
        window.__guestTestsLeadsCount,
        typeof _externalCounts !== 'undefined' && _externalCounts && _externalCounts.leads_count,
        window.visibilityStats && window.visibilityStats.leads_count,
        window.visibilityStats && window.visibilityStats.raw_leads_count,
    ];
    for (var i = 0; i < candidates.length; i++) {
        var parsed = Number(candidates[i]);
        if (Number.isFinite(parsed) && parsed > 0) {
            return parsed;
        }
    }
    return 0;
}

window.toggleProjectVisibility = toggleProjectVisibility;
window.toggleProjectSettingsDrawer = toggleProjectSettingsDrawer;
window.getMutualCatalogCandidateCount = getMutualCatalogCandidateCount;

// --- Attract Testers Bottom Sheet Helper Functions ---
var _gtActiveOrdersCache = null;
var _gtActiveOrdersCacheAt = 0;
var _gtActiveOrdersInFlight = null;
var _gtActiveOrdersReadGeneration = 0;
var _gtArchivedOrdersCache = null;
var _gtArchivedOrdersCacheAt = 0;
var _gtArchivedOrdersInFlight = null;
var _gtStatusModalOrder = null;
const _gtOrdersCancelling = new Set();
const _gtCancelledOrders = new Set();

function excludeCancelledGuaranteedOrders(orders) {
    return (orders || []).filter(function (order) {
        return !_gtCancelledOrders.has(Number(order.id));
    });
}
var PRIVATE_TEST_DURATION_DAYS = 15;

function invalidateGuaranteedOrdersCache() {
    _gtActiveOrdersReadGeneration += 1;
    _gtActiveOrdersCache = null;
    _gtActiveOrdersCacheAt = 0;
    _gtArchivedOrdersCache = null;
    _gtArchivedOrdersCacheAt = 0;
}
window.invalidateGuaranteedOrdersCache = invalidateGuaranteedOrdersCache;

function formatGuaranteedOrderDate(value) {
    var raw = String(value || '');
    // A DATE is a calendar date, not midnight UTC (which is yesterday in US).
    var timestamp = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw + 'T12:00:00' : raw);
    if (!Number.isFinite(timestamp)) return '—';
    try {
        return new Intl.DateTimeFormat(lang === 'ru' ? 'ru-RU' : 'en-US', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        }).format(new Date(timestamp));
    } catch (_) {
        return new Date(timestamp).toLocaleDateString();
    }
}

function getGuaranteedOrderCardMeta(order) {
    if (window.GuaranteedStars) order = window.GuaranteedStars.protectOrder(order);
    var status = String((order && order.status) || '').toLowerCase();
    var startedAt = Date.parse(String((order && order.started_at) || ''));
    var completionDate = formatGuaranteedOrderDate(order && order.completion_date);
    var now = Date.now();

    if (order && order.payment_confirmation_pending) {
        return {
            variant: 'pending',
            badge: getProjectUiText('gtStatusPaymentReceived', 'Payment received · Updating status…'),
            hint: getProjectUiText('gtHintPaymentReceived', 'Your Stars payment was received. We are waiting for Telegram confirmation to update the order.')
        };
    }
    if (status === 'awaiting_payment') {
        return {
            variant: 'pending',
            badge: getProjectUiText('gtStatusAwaitingPayment', 'Awaiting payment'),
            hint: order.payment_method === 'stars'
                ? getProjectUiText('gtHintAwaitingStars', 'Pay with Telegram Stars to start your private testing order.')
                : getProjectUiText('gtHintAwaitingPayment', 'Contact the manager about this order or cancel it.')
        };
    }
    if (status === 'pending') {
        return {
            variant: 'pending',
            badge: getProjectUiText('gtStatusPending', 'Payment verification'),
            hint: getProjectUiText('gtHintPending', 'Your request was received. Please wait while payment and access settings are verified.')
        };
    }
    if (status === 'paid') {
        return {
            variant: 'pending',
            badge: getProjectUiText('gtStatusPaid', 'Paid · Preparing the team'),
            hint: getProjectUiText('gtHintPaid', 'Payment received. Within 12 hours, we will check access and assemble the team. We will contact you if Play Console changes are needed.')
        };
    }
    if (status === 'cancelled') {
        return {
            variant: 'done',
            badge: getProjectUiText('gtStatusCancelled', 'Cancelled'),
            hint: ''
        };
    }
    if (status === 'completed') {
        return {
            variant: 'done',
            day: PRIVATE_TEST_DURATION_DAYS,
            badge: getProjectUiText('gtStatusCompleted', 'Completed'),
            hint: getProjectUiText('gtHintCompleted', 'Your private testing cycle has been completed.')
        };
    }
    if (status === 'in_progress' && Number.isFinite(startedAt)) {
        var day = Math.min(PRIVATE_TEST_DURATION_DAYS, Math.max(1, Math.floor((now - startedAt) / 86400000) + 1));
        return {
            variant: 'active',
            day: day,
            badge: getProjectUiText('gtStatusTestingDay', 'Day {day} of 15', { day: day }),
            hint: getProjectUiText('gtHintTesting', 'Testing is underway. Estimated completion: {completion_date}.', { completion_date: completionDate })
        };
    }
    if (status === 'in_progress') {
        return {
            variant: 'active',
            badge: getProjectUiText('gtStatusCollecting', 'Collecting testers'),
            hint: getProjectUiText('gtHintCollecting', 'We are collecting the team of testers for your app.')
        };
    }
    return {
        variant: 'pending',
        badge: getProjectUiText('gtStatusProcessing', 'Processing order'),
        hint: getProjectUiText('gtHintProcessing', 'We are checking the details of your private testing order.')
    };
}

function renderGuaranteedDraftBanner(container) {
    if (!container) return;
    var existing = container.querySelector('.gt-draft-banner');
    if (existing) existing.remove();

    var draft = null;
    if (typeof window.getGuaranteedTestWizardDraft === 'function') {
        draft = window.getGuaranteedTestWizardDraft();
    }
    if (!draft || !String(draft.app_name || '').trim()) return;

    var step = Number(draft.step || 1);
    var isPayment = step >= 3;
    var banner = document.createElement('div');
    banner.className = 'gt-draft-banner';
    banner.setAttribute('role', 'status');
    banner.innerHTML =
        '<div class="gt-draft-banner__body">' +
            '<p class="gt-draft-banner__text">' +
                window.escapeHTML(getProjectUiText(
                    isPayment ? 'gtDraftBannerPayment' : 'gtDraftBannerSetup',
                    isPayment
                        ? 'You have an unfinished paid testing order'
                        : 'You have an unfinished private testing setup'
                )) +
            '</p>' +
            '<div class="gt-draft-banner__actions">' +
                '<button type="button" class="gt-draft-banner__resume">' +
                    window.escapeHTML(getProjectUiText(
                        isPayment ? 'gtDraftBannerFinishPayment' : 'gtDraftBannerContinue',
                        isPayment ? 'Finish payment' : 'Continue setup'
                    )) +
                '</button>' +
                '<button type="button" class="gt-draft-banner__dismiss">' +
                    window.escapeHTML(getProjectUiText('gtDraftBannerDismiss', '✖ Reset')) +
                '</button>' +
            '</div>' +
        '</div>';

    var resumeBtn = banner.querySelector('.gt-draft-banner__resume');
    var dismissBtn = banner.querySelector('.gt-draft-banner__dismiss');
    if (resumeBtn) {
        resumeBtn.addEventListener('click', function () {
            if (typeof window.resumeGuaranteedTestWizardFromDraft === 'function') {
                window.resumeGuaranteedTestWizardFromDraft();
            }
        });
    }
    if (dismissBtn) {
        dismissBtn.addEventListener('click', function () {
            if (typeof window.clearGuaranteedTestWizardDraft === 'function') {
                window.clearGuaranteedTestWizardDraft();
            }
            banner.remove();
        });
    }

    container.insertBefore(banner, container.firstChild);
}
window.renderGuaranteedDraftBanner = renderGuaranteedDraftBanner;

function buildGuaranteedOrderCardHtml(order, options) {
    if (window.GuaranteedStars) order = window.GuaranteedStars.protectOrder(order);
    options = options || {};
    var meta = getGuaranteedOrderCardMeta(order);
    var id = Number(order && order.id);
    if (!Number.isFinite(id) || id <= 0) return '';
    var isCompleted = String(order.status || '').toLowerCase() === 'completed';
    var isArchivedView = !!options.archived;
    var publicCode = String((order && order.public_code) || '').trim();
    if (!publicCode && id > 0) {
        // Must stay in sync with backend format_guaranteed_order_public_code
        publicCode = 'GT-' + (24766 + id * 41);
    }

    var isCoordinator = !!(order && order.is_coordinator);
    var ownerName = String((order && order.owner_name) || '').trim();
    var ownerUsername = String((order && order.owner_username) || '').trim().replace(/^@+/, '');
    var ownerLabel = [ownerName, ownerUsername ? '@' + ownerUsername : ''].filter(Boolean).join(' ')
        || getProjectUiText('gtContactOwnerFallback', 'Contact owner');
    var coordinatorId = Number(order.coordinator_id || 0);
    var coordinatorName = String(order.coordinator_name || order.coordinator_username || coordinatorId).trim();
    var coordinatorUsername = String(order.coordinator_username || '').trim().replace(/^@+/, '');
    var coordinatorLabel = getProjectUiText('gtCoordinatorContact', '👤 Coordinator: {name}', {
        name: coordinatorName + (coordinatorUsername ? ' (@' + coordinatorUsername + ')' : '')
    });
    var coordinatorChip = isCoordinator
        ? '<span class="guaranteed-order-card__coordinator-chip">' +
            window.escapeHTML(getProjectUiText('gtManagedBadge', '🛡 In management')) +
          '</span>'
        : '';

    var actions =
        '<button type="button" class="btn btn-secondary guaranteed-order-action" onclick="' +
            (isCoordinator ? 'openGuaranteedOrderOwnerChat(' : (coordinatorId > 0 ? 'openGuaranteedOrderCoordinatorChat(' : 'openGuaranteedOrderSupport(')) + id + ')">' +
            window.escapeHTML(isCoordinator ? ownerLabel : (coordinatorId > 0 ? coordinatorLabel : getProjectUiText('gtContactManager', 'Contact manager'))) +
        '</button>';
    var isAwaitingPayment = order.status === 'awaiting_payment' && !order.payment_confirmation_pending && !isCoordinator && !isArchivedView;
    if (isAwaitingPayment) {
        const cancelling = _gtOrdersCancelling.has(id);
        if (order.payment_method === 'stars') {
            actions = '<button type="button" class="btn btn-primary guaranteed-order-action guaranteed-order-action--pay"' + (cancelling ? ' disabled' : '') + ' onclick="payGuaranteedOrderStars(' + id + ', this)">' +
                window.escapeHTML(getProjectUiText('gtPayStars', '⭐️ Pay {stars} Stars', {
                    stars: window.GuaranteedStars.formatCount(Number(order.stars_amount) || window.GuaranteedStars.prices().stars)
                })) + '</button>' + actions;
        }
        actions += '<button type="button" class="btn btn-secondary guaranteed-order-action guaranteed-order-action--cancel' +
            (cancelling ? ' is-processing" disabled aria-busy="true"' : '"') + ' onclick="cancelUnpaidPrivateOrder(' + id + ', this)">' +
            (cancelling ? '<span class="btn-spinner" aria-hidden="true"></span>' : '') +
            window.escapeHTML(cancelling ? getProjectUiText('gtCancellingOrder', 'Cancelling…') : getProjectUiText('gtCancelOrder', 'Cancel')) + '</button>';
    }
    if (isArchivedView && cancelledOrderStorageKey(order)) {
        actions = '<button type="button" class="btn btn-secondary guaranteed-order-action" onclick="hideCancelledPrivateOrder(' + id + ')">' +
            window.escapeHTML(getProjectUiText('gtDeleteCancelled', 'Remove from archive')) + '</button>';
    }
    if (isCompleted && !isArchivedView && !isCoordinator) {
        actions +=
            '<button type="button" class="btn btn-primary guaranteed-order-action" onclick="archiveGuaranteedTestOrder(' + id + ')">' +
                window.escapeHTML(getProjectUiText('gtArchive', 'Archive')) +
            '</button>';
    }

    var progress = '';
    if (Number.isFinite(meta.day) && meta.day > 0) {
        var percent = Math.max(4, Math.min(100, Math.round((meta.day / PRIVATE_TEST_DURATION_DAYS) * 100)));
        progress =
            '<div class="guaranteed-order-card__progress">' +
                '<div class="guaranteed-order-card__progress-track">' +
                    '<div class="guaranteed-order-card__progress-fill" style="width: ' + percent + '%;"></div>' +
                '</div>' +
                '<span class="guaranteed-order-card__progress-label">' +
                    window.escapeHTML(getProjectUiText('gtProgressLabel', 'Day {day} of 15', { day: meta.day })) +
                '</span>' +
            '</div>';
    }

    var codeRow = publicCode
        ? ('<p class="guaranteed-order-card__code">' +
            window.escapeHTML(getProjectUiText('gtOrderCode', 'Order ' + publicCode, { code: publicCode })) +
          '</p>')
        : '';

    var hasArchiveAction = isCompleted && !isArchivedView && !isCoordinator;
    var actionsClass = 'guaranteed-order-card__actions' + (isAwaitingPayment ? ' guaranteed-order-card__actions--awaiting' : '')
        + (hasArchiveAction || isAwaitingPayment ? '' : ' guaranteed-order-card__actions--single');
    var badge = '<span class="guaranteed-order-card__badge">' + window.escapeHTML(meta.badge) + '</span>';
    if (order.can_adjust_day === true && !isArchivedView) {
        badge = '<button type="button" class="guaranteed-order-card__badge guaranteed-order-card__badge--editable" onclick="openPrivateOrderDayModal(' + id + ')" aria-label="' +
            window.escapeHTML(getProjectUiText('gtAdjustDay', 'Adjust testing day')) + '">' + window.escapeHTML(meta.badge) +
            ' <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m16 3 5 5L8 21H3v-5L16 3Z"/><path d="m13 6 5 5"/></svg></button>';
    }

    return (
        '<article class="guaranteed-order-card guaranteed-order-card--' + (meta.variant || 'pending') + (isArchivedView ? ' guaranteed-order-card--archived' : '') + '" data-gt-order-id="' + id + '">' +
            '<div class="guaranteed-order-card__top">' +
                '<h3 class="guaranteed-order-card__name">' + window.escapeHTML(String(order.app_name || getProjectUiText('unknownLabel', 'Unknown app'))) + '</h3>' +
                '<div class="guaranteed-order-card__badges">' +
                    coordinatorChip +
                    (/(?:^|;)\s*plan=full_review(?:\s*;|$)/i.test(String(order.notes || ''))
                        ? '<span class="guaranteed-order-card__review">' + window.escapeHTML(getProjectUiText('gtFullReviewBadge', '🔍 Full App Review')) + '</span>'
                        : '') +
                    badge +
                '</div>' +
            '</div>' +
            codeRow +
            (order.payment_method === 'stars' && order.status === 'awaiting_payment' && !order.payment_confirmation_pending ? '<p class="guaranteed-order-card__price">' +
                window.escapeHTML(window.GuaranteedStars.formatLine(
                    Number(order.stars_amount) || window.GuaranteedStars.prices().stars
                )) + '</p>' : '') +
            '<p class="guaranteed-order-card__hint">' + window.escapeHTML(meta.hint) + '</p>' +
            progress +
            '<dl class="guaranteed-order-card__dates">' +
                '<div><dt>' + window.escapeHTML(getProjectUiText('gtStartDate', 'Start')) + '</dt><dd>' + window.escapeHTML(formatGuaranteedOrderDate(order.started_at)) + '</dd></div>' +
                '<div><dt>' + window.escapeHTML(getProjectUiText('gtEstimatedEnd', 'Estimated end')) + '</dt><dd>' + window.escapeHTML(formatGuaranteedOrderDate(order.completion_date)) + '</dd></div>' +
            '</dl>' +
            '<div class="' + actionsClass + '">' + actions + '</div>' +
        '</article>'
    );
}

function renderGuaranteedOrdersSection(container) {
    if (!container) return;
    var section = document.createElement('section');
    section.className = 'guaranteed-orders-section';
    section.setAttribute('aria-live', 'polite');
    section.hidden = true;
    container.appendChild(section);

    function paintOrders(orders) {
        if (!container.contains(section)) return;
        var safeOrders = window.GuaranteedStars ? window.GuaranteedStars.protectOrders(orders) : (Array.isArray(orders) ? orders : []);
        safeOrders = excludeCancelledGuaranteedOrders(safeOrders);
        if (typeof window.deferUntilProjectsScrollIdle === 'function' && window.deferUntilProjectsScrollIdle(
            'guaranteed-orders',
            function() { paintOrders(safeOrders.slice()); }
        )) return;
        var snapshot = JSON.stringify(safeOrders);
        if (section.dataset.ordersSnapshot === snapshot) return;
        var viewportAnchor = captureProjectViewportAnchor(container);
        section.dataset.ordersSnapshot = snapshot;
        if (!safeOrders.length) {
            section.hidden = true;
            section.innerHTML = '';
            restoreProjectViewportAnchor(viewportAnchor);
            return;
        }
        var cards = safeOrders.map(function (order) {
            return buildGuaranteedOrderCardHtml(order, { archived: false });
        }).join('');
        if (!cards) {
            section.hidden = true;
            section.innerHTML = '';
            restoreProjectViewportAnchor(viewportAnchor);
            return;
        }
        section.hidden = false;
        section.innerHTML =
            '<h2 class="guaranteed-orders-section__title">' +
                window.escapeHTML(getProjectUiText('gtOrdersSectionTitle', 'Private Testing')) +
            '</h2>' +
            '<div class="guaranteed-orders-section__list">' + cards + '</div>';
        restoreProjectViewportAnchor(viewportAnchor);
    }

    // Reuse the last confirmed contract snapshot synchronously. This keeps the
    // mutual-project cards at a stable Y position when the user returns here.
    if (Array.isArray(_gtActiveOrdersCache)) paintOrders(_gtActiveOrdersCache);

    loadVisibleGuaranteedOrders(false).then(function (orders) {
        paintOrders(orders);
    }).catch(function () {
        if (!Array.isArray(_gtActiveOrdersCache) || !_gtActiveOrdersCache.length) {
            section.hidden = true;
        }
    });
}

async function loadVisibleGuaranteedOrders(forceRefresh, options) {
    options = options || {};
    var now = Date.now();
    if (!forceRefresh && _gtActiveOrdersCache && (now - _gtActiveOrdersCacheAt) < 30000) {
        return window.GuaranteedStars ? window.GuaranteedStars.protectOrders(_gtActiveOrdersCache) : _gtActiveOrdersCache;
    }
    if (_gtActiveOrdersInFlight && !options.freshRequest) return _gtActiveOrdersInFlight;
    var generation = ++_gtActiveOrdersReadGeneration;
    var request = (async function() {
        var controller = options.timeoutMs ? new AbortController() : null;
        var timeout = controller && setTimeout(function() { controller.abort(); }, options.timeoutMs);
        try {
            var apiBase = (window.App && window.App.API_BASE) || window.API_BASE || '';
            var initData = (typeof getTelegramInitDataRaw === 'function')
                ? getTelegramInitDataRaw()
                : ((window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData) || '');
            var resp = await fetch(apiBase + '/guaranteed-test-orders/mine?init_data=' + encodeURIComponent(initData), {
                signal: controller ? controller.signal : undefined, cache: 'no-store'
            });
            var data = await resp.json();
            if (generation === _gtActiveOrdersReadGeneration && resp.ok && data && data.status === 'success' && Array.isArray(data.orders)) {
                _gtActiveOrdersCache = excludeCancelledGuaranteedOrders(
                    window.GuaranteedStars ? window.GuaranteedStars.protectOrders(data.orders) : data.orders
                );
                _gtActiveOrdersCacheAt = Date.now();
                return window.GuaranteedStars ? window.GuaranteedStars.protectOrders(_gtActiveOrdersCache) : _gtActiveOrdersCache;
            }
        } catch (e) {
            console.warn('Failed to load guaranteed orders:', e);
        } finally {
            if (timeout) clearTimeout(timeout);
        }
        return window.GuaranteedStars ? window.GuaranteedStars.protectOrders(_gtActiveOrdersCache) : (_gtActiveOrdersCache || []);
    })();
    _gtActiveOrdersInFlight = request;
    try {
        return await request;
    } finally {
        if (_gtActiveOrdersInFlight === request) _gtActiveOrdersInFlight = null;
    }
}

async function loadArchivedGuaranteedOrders(forceRefresh) {
    var now = Date.now();
    if (!forceRefresh && _gtArchivedOrdersCache && (now - _gtArchivedOrdersCacheAt) < 30000) {
        return _gtArchivedOrdersCache;
    }
    if (_gtArchivedOrdersInFlight) return _gtArchivedOrdersInFlight;
    var request = (async function() {
        try {
            var apiBase = (window.App && window.App.API_BASE) || window.API_BASE || '';
            var initData = (typeof getTelegramInitDataRaw === 'function')
                ? getTelegramInitDataRaw()
                : ((window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData) || '');
            var resp = await fetch(apiBase + '/guaranteed-test-orders/archived?init_data=' + encodeURIComponent(initData));
            var data = await resp.json();
            if (data && data.status === 'success' && Array.isArray(data.orders)) {
                _gtArchivedOrdersCache = data.orders;
                _gtArchivedOrdersCacheAt = Date.now();
                return _gtArchivedOrdersCache;
            }
        } catch (e) {
            console.warn('Failed to load archived guaranteed orders:', e);
        }
        return _gtArchivedOrdersCache || [];
    })();
    _gtArchivedOrdersInFlight = request;
    try {
        return await request;
    } finally {
        if (_gtArchivedOrdersInFlight === request) _gtArchivedOrdersInFlight = null;
    }
}

// Compatibility for existing project-level private-testing actions.
var fetchActiveGuaranteedOrders = loadVisibleGuaranteedOrders;

function getGuaranteedOrderById(orderId) {
    var active = Array.isArray(_gtActiveOrdersCache) ? _gtActiveOrdersCache : [];
    var archived = Array.isArray(_gtArchivedOrdersCache) ? _gtArchivedOrdersCache : [];
    var all = active.concat(archived);
    var order = all.find(function (row) { return Number(row && row.id) === Number(orderId); }) || null;
    return window.GuaranteedStars ? window.GuaranteedStars.protectOrder(order) : order;
}

async function payGuaranteedOrderStars(orderId, button) {
    var order = getGuaranteedOrderById(orderId);
    if (_gtOrdersCancelling.has(Number(orderId)) || !order || order.payment_confirmation_pending || order.payment_method !== 'stars' || order.status !== 'awaiting_payment' || order.is_coordinator) return;
    return window.GuaranteedStars.pay(order, { button: button });
}
window.payGuaranteedOrderStars = payGuaranteedOrderStars;

async function cancelUnpaidPrivateOrder(orderId, button) {
    var order = getGuaranteedOrderById(orderId);
    if (order && (order.payment_confirmation_pending || order.status !== 'awaiting_payment')) return;
    const id = Number(orderId);
    if (button.disabled || _gtOrdersCancelling.has(id)) return;
    _gtOrdersCancelling.add(id);
    const payButton = button.closest('.guaranteed-order-card')?.querySelector('.guaranteed-order-action--pay');
    const payWasDisabled = payButton?.disabled;
    if (payButton) payButton.disabled = true;
    button.disabled = true;
    button.classList.add('is-processing');
    button.setAttribute('aria-busy', 'true');
    button.textContent = getProjectUiText('gtCancellingOrder', 'Cancelling…');
    button.insertAdjacentHTML('afterbegin', '<span class="btn-spinner" aria-hidden="true"></span>');
    let cancelled = false;
    try {
        var result = await window.cancelGuaranteedTestOrder(orderId);
        if (!result.ok) throw new Error('cancel_failed');
        cancelled = true;
        _gtCancelledOrders.add(id);
        const remainingOrders = excludeCancelledGuaranteedOrders(_gtActiveOrdersCache);
        invalidateGuaranteedOrdersCache();
        _gtActiveOrdersCache = remainingOrders;

        // Use the mounted card: the projects list may have re-rendered while the request was pending.
        const card = document.querySelector('#tab-projects .guaranteed-order-card[data-gt-order-id="' + id + '"]');
        const section = card?.closest('.guaranteed-orders-section');
        card?.remove();
        if (section && !section.querySelector('.guaranteed-order-card')) section.hidden = true;

        if (typeof showToast === 'function') showToast(getProjectUiText('gtOrderCancelledToast', 'Order cancelled'));
        renderArchivedProjects(true);
    } catch (_) {
        if (!cancelled && typeof showToast === 'function') showToast(getProjectUiText('gtCancelFailed', 'Could not cancel. Please try again.'));
    } finally {
        _gtOrdersCancelling.delete(id);
        if (!cancelled) {
            const currentCard = document.querySelector('#tab-projects .guaranteed-order-card[data-gt-order-id="' + id + '"]');
            const currentButton = currentCard?.querySelector('.guaranteed-order-action--cancel') || button;
            const currentPay = currentCard?.querySelector('.guaranteed-order-action--pay') || payButton;
            currentButton.disabled = false;
            currentButton.classList.remove('is-processing');
            currentButton.removeAttribute('aria-busy');
            currentButton.textContent = getProjectUiText('gtCancelOrder', 'Cancel');
            if (currentPay) currentPay.disabled = !!payWasDisabled;
        }
    }
}
window.cancelUnpaidPrivateOrder = cancelUnpaidPrivateOrder;

function cancelledOrderStorageKey(order) {
    const userId = Number(window.Telegram?.WebApp?.initDataUnsafe?.user?.id);
    if (!order || order.status !== 'cancelled' || order.is_coordinator || !userId) return '';
    const apiBase = window.App?.API_BASE || window.API_BASE || '';
    return 'dt_gt_hidden:' + apiBase + ':' + userId + ':' + Number(order.id);
}

window.hideCancelledPrivateOrder = function (orderId) {
    const key = cancelledOrderStorageKey(getGuaranteedOrderById(orderId));
    if (!key || !window.confirm(getProjectUiText('gtDeleteCancelledConfirm', 'Remove this cancelled order from the archive on this device?'))) return;
    try {
        localStorage.setItem(key, '1');
        renderArchivedProjects(true);
    } catch (_) {
        if (typeof showToast === 'function') showToast(getProjectUiText('gtDeleteCancelledFailed', 'Could not remove the order. Please try again.'));
    }
};

function openGuaranteedOrderSupport(orderId) {
    var order = getGuaranteedOrderById(orderId);
    window.GuaranteedStars.contactManager(order && order.app_name);
}
window.openGuaranteedOrderSupport = openGuaranteedOrderSupport;

function openGuaranteedOrderOwnerChat(orderId) {
    var order = getGuaranteedOrderById(orderId);
    if (!order || !order.is_coordinator) return;

    openGuaranteedOrderPersonChat(order.user_id, order.owner_username);
}
window.openGuaranteedOrderOwnerChat = openGuaranteedOrderOwnerChat;

function openGuaranteedOrderCoordinatorChat(orderId) {
    var order = getGuaranteedOrderById(orderId);
    if (order && Number(order.coordinator_id) > 0) openGuaranteedOrderPersonChat(order.coordinator_id, order.coordinator_username);
}
window.openGuaranteedOrderCoordinatorChat = openGuaranteedOrderCoordinatorChat;

function openGuaranteedOrderPersonChat(personId, personUsername) {
    var username = String(personUsername || '').trim().replace(/^@+/, '');
    var ownerId = Number(personId);
    var targetUrl = username
        ? 'https://t.me/' + encodeURIComponent(username)
        : (Number.isFinite(ownerId) && ownerId > 0 ? 'tg://user?id=' + ownerId : '');
    if (!targetUrl) return;

    try {
        if (targetUrl.indexOf('https://') === 0 && window.Telegram && window.Telegram.WebApp && typeof window.Telegram.WebApp.openTelegramLink === 'function') {
            window.Telegram.WebApp.openTelegramLink(targetUrl);
        } else if (window.Telegram && window.Telegram.WebApp && typeof window.Telegram.WebApp.openLink === 'function') {
            window.Telegram.WebApp.openLink(targetUrl);
        } else {
            window.open(targetUrl, '_blank');
        }
    } catch (error) {
        window.open(targetUrl, '_blank');
    }
}

async function archiveGuaranteedTestOrder(orderId) {
    var id = Number(orderId);
    if (!Number.isFinite(id) || id <= 0) return;
    var initData = (typeof getTelegramInitDataRaw === 'function')
        ? getTelegramInitDataRaw()
        : ((window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData) || '');
    if (!initData) {
        if (typeof showToast === 'function') showToast(getProjectUiText('gtArchiveFailed', 'Could not archive the order. Please reopen the app and try again.'));
        return;
    }
    try {
        var apiBase = (window.App && window.App.API_BASE) || window.API_BASE || '';
        var response = await fetch(apiBase + '/guaranteed-test-orders/' + id + '/archive', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ init_data: initData })
        });
        var payload = {};
        try { payload = await response.json(); } catch (_) {}
        if (!response.ok || (payload && payload.status === 'error')) {
            throw new Error('guaranteed_order_archive_failed');
        }
        invalidateGuaranteedOrdersCache();
        if (typeof showToast === 'function') showToast(getProjectUiText('gtArchiveSuccess', 'Order moved to archive.'));
        renderProjects(true);
        try { renderArchivedProjects(true); } catch (_) { /* ignore */ }
    } catch (error) {
        console.warn('Failed to archive guaranteed order:', error);
        if (typeof showToast === 'function') showToast(getProjectUiText('gtArchiveFailed', 'Could not archive the order. Please try again.'));
    }
}
window.archiveGuaranteedTestOrder = archiveGuaranteedTestOrder;

function getGuaranteedTestingPackage(value) {
    var raw = String(value || '').trim();
    if (/^[A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)+$/.test(raw)) return raw;
    try {
        var url = new URL(raw);
        if (!/^https?:$/.test(url.protocol) || url.hostname !== 'play.google.com') return '';
        var path = url.pathname.replace(/\/+$/, '');
        var match = path.match(/^\/apps\/testing\/([^/]+)$/);
        var pkg = match ? decodeURIComponent(match[1])
            : (path === '/store/apps/details' ? url.searchParams.get('id') || '' : '');
        return /^[A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)+$/.test(pkg) ? pkg : '';
    } catch (_) {
        return '';
    }
}

function getGuaranteedOrderNotesIdentity(notes) {
    var fields = Object.create(null);
    String(notes || '').split(';').forEach(function(part) {
        var equals = part.indexOf('=');
        if (equals > 0) fields[part.slice(0, equals).trim().toLowerCase()] = part.slice(equals + 1).trim();
    });
    return fields;
}

function findActiveGuaranteedOrderForProject(project, orders) {
    if (!project || !Array.isArray(orders) || !orders.length) return null;
    var projectId = Number(project.id || project.app_id || 0);
    var pkg = getGuaranteedTestingPackage(project.package || project.package_name);

    for (var i = 0; i < orders.length; i++) {
        var order = orders[i] || {};
        var status = String(order.status || '').trim().toLowerCase();
        // `/mine` now includes completed non-archived orders for the dashboard;
        // they must not block a new private-testing order for the same app.
        if (['awaiting_payment', 'pending', 'paid', 'in_progress'].indexOf(status) === -1 || order.archived_at) continue;
        // `/mine` includes coordinator orders, not just the customer's orders.
        var viewerId = Number(window.App && window.App.userId || 0);
        if (order.is_coordinator && Number(order.user_id) !== viewerId) continue;
        var notes = getGuaranteedOrderNotesIdentity(order.notes);
        // The submitted Play link is authoritative if prefill metadata is stale.
        var orderPkg = getGuaranteedTestingPackage(order.testing_link) || getGuaranteedTestingPackage(notes.package);
        if (pkg && orderPkg) {
            if (pkg === orderPkg) return order;
            continue;
        }
        if (projectId > 0 && /^\d+$/.test(notes.app_id || '') && Number(notes.app_id) === projectId) return order;
    }
    return null;
}

function getGuaranteedOrderStatusLabel(order) {
    var status = String((order && order.status) || '').toLowerCase();
    if (status === 'in_progress') {
        return lang === 'ru' ? 'В работе' : 'In progress';
    }
    if (status === 'paid') {
        return lang === 'ru' ? 'Оплата получена' : 'Paid';
    }
    return lang === 'ru' ? 'На исполнении' : 'Processing';
}

function openHandsFreeOrderStatusModal(order) {
    _gtStatusModalOrder = order || null;
    ensureHandsFreeStatusModal();
    var overlay = document.getElementById('gtw-order-status-overlay');
    if (!overlay || !order) return;

    var code = String(order.public_code || ('GT-' + (24766 + Number(order.id || 0) * 41)));
    var statusLabel = getGuaranteedOrderStatusLabel(order);
    var titleEl = document.getElementById('gtw-order-status-title');
    var codeEl = document.getElementById('gtw-order-status-code');
    var appEl = document.getElementById('gtw-order-status-app');
    var statusEl = document.getElementById('gtw-order-status-value');
    var linkEl = document.getElementById('gtw-order-status-link');

    if (titleEl) titleEl.textContent = lang === 'ru' ? 'Заявка на исполнении' : 'Order in progress';
    if (codeEl) codeEl.textContent = '#' + code;
    if (appEl) appEl.textContent = String(order.app_name || '—');
    if (statusEl) statusEl.textContent = statusLabel;
    if (linkEl) linkEl.textContent = String(order.testing_link || '—');
    [['code', 'Заказ', 'Order'], ['app', 'Приложение', 'App'], ['value', 'Статус', 'Status']].forEach(function(row) {
        var value = document.getElementById('gtw-order-status-' + row[0]);
        if (value && value.previousElementSibling) value.previousElementSibling.textContent = lang === 'ru' ? row[1] : row[2];
    });
    var note = overlay.querySelector('.gtw-order-status-note');
    if (note) note.textContent = lang === 'ru'
        ? 'Заказ для этого приложения уже в работе. По вопросам — напишите в поддержку.'
        : 'An order for this app is already in progress. Contact support if you need help.';
    var support = overlay.querySelector('.gtw-continue-btn');
    if (support) support.textContent = lang === 'ru' ? 'Связаться с поддержкой' : 'Contact support';
    var close = document.getElementById('gtw-order-status-close');
    if (close) close.textContent = lang === 'ru' ? 'Закрыть' : 'Close';

    overlay.style.display = 'flex';
}
window.openHandsFreeOrderStatusModal = openHandsFreeOrderStatusModal;

async function focusGuaranteedTestOrder(orderId, options) {
    options = options || {};
    var id = Number(orderId);
    if (!Number.isSafeInteger(id) || id <= 0) return;
    var order = getGuaranteedOrderById(id);
    if (!order) {
        // A successful submission may have invalidated the cache since the
        // sheet was painted. Recover once instead of leaving a dead button.
        return loadVisibleGuaranteedOrders(false).then(function() {
            if (getGuaranteedOrderById(id)) return focusGuaranteedTestOrder(id, options);
            else if (typeof showToast === 'function') showToast(lang === 'ru'
                ? 'Заказ сейчас недоступен. Обновите список проектов.'
                : 'This order is unavailable. Please refresh your projects.');
        });
    }
    closeAttractTestersSheet();
    var tab = document.getElementById('tab-projects');
    if (tab && !tab.classList.contains('active') && typeof window.switchTab === 'function') window.switchTab('projects');

    function focusCard() {
        var card = document.querySelector('#tab-projects .guaranteed-order-card[data-gt-order-id="' + id + '"]');
        if (!card || !card.getClientRects().length) return false;
        var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        card.setAttribute('tabindex', '-1');
        card.focus({ preventScroll: true });
        card.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
        card.classList.remove('guaranteed-order-card--focused');
        void card.offsetWidth;
        card.classList.add('guaranteed-order-card--focused');
        clearTimeout(card._gtFocusTimer);
        card._gtFocusTimer = setTimeout(function() { card.classList.remove('guaranteed-order-card--focused'); }, options.highlightMs || 4000);
        return true;
    }
    if (focusCard()) return true;
    // Normally the confirmed cache has already painted the card. Also handle
    // a deferred dashboard render without refetching orders or polling the API.
    return new Promise(function(resolve) {
        var observer = new MutationObserver(function() {
            if (focusCard()) { observer.disconnect(); clearTimeout(timeout); resolve(true); }
        });
        if (tab) observer.observe(tab, { childList: true, subtree: true });
        var timeout = setTimeout(function() {
            observer.disconnect();
            var focused = focusCard();
            if (!focused && !options.confirmation && (!tab || tab.classList.contains('active'))) openHandsFreeOrderStatusModal(order);
            resolve(focused);
        }, 1500);
        if (typeof window.reconcileProjectsView === 'function') window.reconcileProjectsView();
        else if (typeof renderProjects === 'function') renderProjects(true);
    });
}
window.focusGuaranteedTestOrder = focusGuaranteedTestOrder;

function closeHandsFreeOrderStatusModal(event) {
    var overlay = document.getElementById('gtw-order-status-overlay');
    if (!overlay) return;
    if (event && event.target && event.target !== overlay && event.target.id !== 'gtw-order-status-close') return;
    overlay.style.display = 'none';
}
window.closeHandsFreeOrderStatusModal = closeHandsFreeOrderStatusModal;

function openHandsFreeSupportChat() {
    var order = _gtStatusModalOrder || {};
    var code = String(order.public_code || '');
    var text = code
        ? ('Support request for order #' + code)
        : 'Support request for Private Testing order';
    var targetUrl = 'https://t.me/garantXchange?text=' + encodeURIComponent(text);
    if (window.Telegram && window.Telegram.WebApp && typeof window.Telegram.WebApp.openTelegramLink === 'function') {
        window.Telegram.WebApp.openTelegramLink(targetUrl);
    } else {
        window.open(targetUrl, '_blank');
    }
}
window.openHandsFreeSupportChat = openHandsFreeSupportChat;

function ensureHandsFreeStatusModal() {
    if (document.getElementById('gtw-order-status-overlay')) return;
    var note = (typeof lang !== 'undefined' && lang === 'ru')
        ? 'Повторная заявка недоступна, пока текущая в работе. По вопросам — напишите в поддержку.'
        : 'A new order cannot be placed while this one is active. Contact support if you need help.';
    var supportLabel = (typeof lang !== 'undefined' && lang === 'ru') ? 'СВЯЗАТЬСЯ С ПОДДЕРЖКОЙ' : 'CONTACT SUPPORT';
    var closeLabel = (typeof lang !== 'undefined' && lang === 'ru') ? 'Закрыть' : 'Close';
    var div = document.createElement('div');
    div.innerHTML =
        '<div id="gtw-order-status-overlay" class="gtw-order-status-overlay" style="display:none;" onclick="closeHandsFreeOrderStatusModal(event)">' +
            '<div class="gtw-order-status-card" role="dialog" aria-modal="true" aria-labelledby="gtw-order-status-title" onclick="event.stopPropagation()">' +
                '<h3 id="gtw-order-status-title" class="gtw-order-status-title">Order in progress</h3>' +
                '<div class="gtw-order-status-row"><span>Order</span><strong id="gtw-order-status-code">—</strong></div>' +
                '<div class="gtw-order-status-row"><span>App</span><strong id="gtw-order-status-app">—</strong></div>' +
                '<div class="gtw-order-status-row"><span>Status</span><strong id="gtw-order-status-value">—</strong></div>' +
                '<div class="gtw-order-status-link" id="gtw-order-status-link">—</div>' +
                '<p class="gtw-order-status-note">' + note + '</p>' +
                '<button type="button" class="gtw-continue-btn" onclick="openHandsFreeSupportChat()">' + supportLabel + '</button>' +
                '<button type="button" class="gtw-payment-flow-cancel" id="gtw-order-status-close" onclick="closeHandsFreeOrderStatusModal(event)">' + closeLabel + '</button>' +
            '</div>' +
        '</div>';
    document.body.appendChild(div.firstElementChild);
}

function openMutualCatalogTesterSearch(projectId) {
    closeAttractTestersSheet();
    if (window.tg && window.tg.HapticFeedback) window.tg.HapticFeedback.impactOccurred('light');
    if (typeof window.switchTab === 'function') {
        window.switchTab('market');
    }
    if (typeof window.switchMarketSubTab === 'function') {
        window.switchMarketSubTab('seeking');
    }
}
window.openMutualCatalogTesterSearch = openMutualCatalogTesterSearch;

function _attractGtOrderKey(project, activeOrders) {
    var activeGtOrder = findActiveGuaranteedOrderForProject(project, activeOrders);
    if (!activeGtOrder) return '';
    return String(activeGtOrder.id || activeGtOrder.public_code || 'active');
}

function _buildAttractHandsFreeItemHtml(projectId, project, activeOrders) {
    var activeGtOrder = findActiveGuaranteedOrderForProject(project, activeOrders);
    var gtKey = _attractGtOrderKey(project, activeOrders);
    if (activeGtOrder) {
        var statusLabel = window.escapeHTML(getGuaranteedOrderStatusLabel(activeGtOrder));
        var code = window.escapeHTML(String(activeGtOrder.public_code || ''));
        var subtitle = lang === 'ru'
            ? ('Заявка #' + code + ' уже в работе. Нажмите, чтобы перейти к заказу.')
            : ('Order #' + code + ' is in progress. Tap to view your order.');
        return (
            '<button type="button" id="attract-gt-slot" class="attract-sheet-item attract-sheet-item--gt-active" data-gt-key="' + window.escapeHTML(gtKey) + '" onclick="focusGuaranteedTestOrder(' + Number(activeGtOrder.id) + ');">' +
                '<div class="attract-sheet-item-icon">🛡️</div>' +
                '<div class="attract-sheet-item-info">' +
                    '<div class="attract-sheet-item-title-row">' +
                        '<div class="attract-sheet-item-title">' + window.escapeHTML(window.t('attractHandsFreeTitle', {}, lang)) + '</div>' +
                        '<span class="attract-sheet-item-badge accent-yellow">' + statusLabel + '</span>' +
                    '</div>' +
                    '<div class="attract-sheet-item-subtitle">' + window.escapeHTML(subtitle) + '</div>' +
                '</div>' +
                '<span class="attract-sheet-item-chevron">›</span>' +
            '</button>'
        );
    }
    return (
        '<div id="attract-gt-slot" class="attract-sheet-item" data-gt-key="" onclick="closeAttractTestersSheet(); openHandsFreeTestingWizard(' + projectId + ');">' +
            '<div class="attract-sheet-item-icon">🛡️</div>' +
            '<div class="attract-sheet-item-info">' +
                '<div class="attract-sheet-item-title">' + window.escapeHTML(window.t('attractHandsFreeTitle', {}, lang)) + '</div>' +
                '<div class="attract-sheet-item-subtitle">' + window.escapeHTML(window.t('attractHandsFreeSubtitle', {}, lang)) + '</div>' +
            '</div>' +
            '<span class="attract-sheet-item-chevron">›</span>' +
        '</div>'
    );
}

function _fillAttractTestersSheet(projectId, project, activeOrders) {
    var content = document.getElementById('attract-testers-sheet-content');
    if (!content) return;

    var guestCount = getGuestProjectsCount();
    var leadsCount = getLeadsRadarCount();
    var testersList = Array.isArray(project.testers) ? project.testers : [];
    var manualCount = testersList.filter(function (t) { return t.join_type === 'manual'; }).length;
    var handsFreeItemHtml = _buildAttractHandsFreeItemHtml(projectId, project, activeOrders);

    content.innerHTML = `
        <!-- Item 1: Mutual Testing Catalog & Mass Invite Hub -->
        <div class="attract-sheet-hub-card">
            <div class="attract-sheet-hub-header">
                <div class="attract-sheet-hub-icon">👥</div>
                <div class="attract-sheet-hub-info">
                    <div class="attract-sheet-item-title-row">
                        <div class="attract-sheet-item-title">${window.escapeHTML(window.t('attractMutualCatalogTitle', {}, lang))}</div>
                        <span id="attract-catalog-available-badge" class="attract-sheet-item-badge accent-green">${window.escapeHTML(window.t('badgeAvailable', { count: getMutualCatalogCandidateCount() }, lang))}</span>
                    </div>
                    <div class="attract-sheet-item-subtitle">${window.escapeHTML(window.t('attractMutualCatalogSubtitle', {}, lang))}</div>
                </div>
            </div>
            <div class="attract-sheet-hub-actions">
                <button type="button" class="attract-sheet-hub-btn" onclick="openMutualCatalogTesterSearch(${projectId});">
                    <span class="attract-sheet-hub-btn-icon">🔍</span>
                    <span class="attract-sheet-hub-btn-content">
                        <span class="attract-sheet-hub-btn-title">${window.escapeHTML(window.t('attractMutualCatalogActionManual', {}, lang))}</span>
                        <span class="attract-sheet-hub-btn-desc">${window.escapeHTML(window.t('attractMutualCatalogActionManualDesc', {}, lang))}</span>
                    </span>
                </button>
                <button type="button" class="attract-sheet-hub-btn" onclick="openMassInviteModal(${projectId});">
                    <span class="attract-sheet-hub-btn-icon">⚡</span>
                    <span class="attract-sheet-hub-btn-content">
                        <span class="attract-sheet-hub-btn-title">${window.escapeHTML(window.t('attractMutualCatalogActionAuto', {}, lang))}</span>
                        <span class="attract-sheet-hub-btn-desc">${window.escapeHTML(window.t('attractMutualCatalogActionAutoDesc', {}, lang))}</span>
                    </span>
                </button>
            </div>
        </div>

        <!-- Item 2: Guest Projects -->
        <div class="attract-sheet-item" onclick="closeAttractTestersSheet(); openGuestProjectsTesterSearch(${projectId});">
            <div class="attract-sheet-item-icon">👽</div>
            <div class="attract-sheet-item-info">
                <div class="attract-sheet-item-title-row">
                    <div class="attract-sheet-item-title">${window.escapeHTML(window.t('attractGuestTitle', {}, lang))}</div>
                    <span class="attract-sheet-item-badge accent-blue">${window.escapeHTML(window.t('badgeWaiting', { count: guestCount }, lang))}</span>
                </div>
                <div class="attract-sheet-item-subtitle">${window.escapeHTML(window.t('attractGuestSubtitle', {}, lang))}</div>
            </div>
            <span class="attract-sheet-item-chevron">›</span>
        </div>

        <!-- Item 3: Leads Radar -->
        <div class="attract-sheet-item" onclick="closeAttractTestersSheet(); handleLeadsRadarAction();">
            <div class="attract-sheet-item-icon">📡</div>
            <div class="attract-sheet-item-info">
                <div class="attract-sheet-item-title-row">
                    <div class="attract-sheet-item-title">${window.escapeHTML(window.t('attractLeadsTitle', {}, lang))}</div>
                    <span class="attract-sheet-item-badge accent-yellow">${window.escapeHTML(window.t('badgeNew', { count: leadsCount }, lang))}</span>
                </div>
                <div class="attract-sheet-item-subtitle">${window.escapeHTML(window.t('attractLeadsSubtitle', {}, lang))}</div>
            </div>
            <span class="attract-sheet-item-chevron">›</span>
        </div>

        <!-- Item 4: Add manually -->
        <div class="attract-sheet-item" onclick="closeAttractTestersSheet(); openManualExternalAddModal(${projectId}, event);">
            <div class="attract-sheet-item-icon">➕</div>
            <div class="attract-sheet-item-info">
                <div class="attract-sheet-item-title-row">
                    <div class="attract-sheet-item-title">${window.escapeHTML(window.t('attractManualTitle', {}, lang))}</div>
                    <span class="attract-sheet-item-badge accent-blue">${window.escapeHTML(window.t('badgeManualAdded', { count: manualCount }, lang))}</span>
                </div>
                <div class="attract-sheet-item-subtitle">${window.escapeHTML(window.t('attractManualSubtitle', {}, lang))}</div>
            </div>
            <span class="attract-sheet-item-chevron">›</span>
        </div>

        <!-- Item 5: Invites & Exchange -->
        <div class="attract-sheet-item" onclick="closeAttractTestersSheet(); openInviteModal(${projectId});">
            <div class="attract-sheet-item-icon">🔗</div>
            <div class="attract-sheet-item-info">
                <div class="attract-sheet-item-title">${window.escapeHTML(window.t('attractInviteTitle', {}, lang))}</div>
                <div class="attract-sheet-item-subtitle">${window.escapeHTML(window.t('attractInviteSubtitle', {}, lang))}</div>
            </div>
            <span class="attract-sheet-item-chevron">›</span>
        </div>

        <!-- Item 6: Private Testing -->
        ${handsFreeItemHtml}
    `;
}

function openAttractTestersSheet(projectId, options) {
    var project = myProjects.find(function (p) { return p.id === projectId; });
    if (!project) return;

    var overlay = document.getElementById('attract-testers-sheet-overlay');
    var content = document.getElementById('attract-testers-sheet-content');
    if (!overlay || !content) return;

    overlay.setAttribute('data-project-id', String(projectId));
    _fillAttractTestersSheet(projectId, project, Array.isArray(_gtActiveOrdersCache) ? _gtActiveOrdersCache : []);
    if (options && options.fromMarket) {
        var marketButton = content.querySelector('[onclick^="openMutualCatalogTesterSearch"]');
        if (marketButton) marketButton.remove();
    }

    if (!overlay.classList.contains('is-active')) {
        requestAnimationFrame(function () {
            overlay.classList.add('is-active');
        });
    }
    if (window.tg && window.tg.HapticFeedback) window.tg.HapticFeedback.impactOccurred('light');

    if (typeof loadMutualFeed === 'function') {
        Promise.resolve(loadMutualFeed()).then(function () {
            if (!overlay.classList.contains('is-active')) return;
            if (overlay.getAttribute('data-project-id') !== String(projectId)) return;
            _syncAttractCatalogAvailableBadge();
        }).catch(function () {});
    }

    if (typeof prefetchMassInvitePlan === 'function') {
        prefetchMassInvitePlan(projectId);
    }

    loadVisibleGuaranteedOrders(false).then(function (orders) {
        if (!overlay.classList.contains('is-active')) return;
        if (overlay.getAttribute('data-project-id') !== String(projectId)) return;
        var slot = document.getElementById('attract-gt-slot');
        var nextKey = _attractGtOrderKey(project, orders);
        if (!slot || slot.getAttribute('data-gt-key') === nextKey) return;
        slot.outerHTML = _buildAttractHandsFreeItemHtml(projectId, project, orders);
    }).catch(function () {});
}

function closeAttractTestersSheet(event) {
    const overlay = document.getElementById('attract-testers-sheet-overlay');
    if (!overlay) return;
    if (event && event.target !== overlay) return;
    overlay.classList.remove('is-active');
}

let _deviceProfileGateCtx = null;

function openDeviceProfileRequiredModal(opts) {
    opts = opts || {};
    _deviceProfileGateCtx = opts;
    var modal = document.getElementById('device-profile-required-modal');
    if (!modal) return;
    var titleEl = document.getElementById('device-profile-required-title');
    var textEl = document.getElementById('device-profile-required-text');
    var primaryBtn = document.getElementById('device-profile-required-primary');
    var secondaryBtn = document.getElementById('device-profile-required-secondary');
    if (titleEl) titleEl.textContent = opts.title || window.t('deviceGateMassTitle', {}, lang);
    if (textEl) textEl.textContent = opts.text || window.t('deviceGateMassText', {}, lang);
    if (primaryBtn) primaryBtn.textContent = opts.primaryLabel || window.t('deviceGateFillBtn', {}, lang);
    if (secondaryBtn) {
        if (opts.skippable) {
            secondaryBtn.style.display = '';
            secondaryBtn.textContent = opts.secondaryLabel || window.t('deviceGateSkipBtn', {}, lang);
            secondaryBtn.onclick = skipDeviceProfileRequiredModal;
        } else {
            secondaryBtn.style.display = '';
            secondaryBtn.textContent = window.t('btnCancel', {}, lang);
            secondaryBtn.onclick = function() { closeDeviceProfileRequiredModal(); };
        }
    }
    modal.classList.add('active');
    if (window.tg && window.tg.HapticFeedback) window.tg.HapticFeedback.impactOccurred('light');
    if (typeof syncTelegramBackButton === 'function') syncTelegramBackButton();
}
window.openDeviceProfileRequiredModal = openDeviceProfileRequiredModal;

function closeDeviceProfileRequiredModal(event) {
    if (event && event.target && event.currentTarget && event.target !== event.currentTarget) return;
    var modal = document.getElementById('device-profile-required-modal');
    if (modal) modal.classList.remove('active');
    if (!event || event.target === event.currentTarget) {
        _deviceProfileGateCtx = null;
    }
    if (typeof syncTelegramBackButton === 'function') syncTelegramBackButton();
}
window.closeDeviceProfileRequiredModal = closeDeviceProfileRequiredModal;

function skipDeviceProfileRequiredModal() {
    var ctx = _deviceProfileGateCtx || {};
    _deviceProfileGateCtx = null;
    var modal = document.getElementById('device-profile-required-modal');
    if (modal) modal.classList.remove('active');
    if (typeof syncTelegramBackButton === 'function') syncTelegramBackButton();
    if (typeof ctx.onSkip === 'function') ctx.onSkip();
}
window.skipDeviceProfileRequiredModal = skipDeviceProfileRequiredModal;

function proceedToDeviceProfileFromRequiredModal() {
    var ctx = _deviceProfileGateCtx;
    var modal = document.getElementById('device-profile-required-modal');
    if (modal) modal.classList.remove('active');
    _deviceProfileGateCtx = ctx || null;
    if (typeof syncTelegramBackButton === 'function') syncTelegramBackButton();
    if (typeof openDeviceInfoEditorModal === 'function') {
        openDeviceInfoEditorModal();
    }
}
window.proceedToDeviceProfileFromRequiredModal = proceedToDeviceProfileFromRequiredModal;

function consumeDeviceProfileGateCtx() {
    var ctx = _deviceProfileGateCtx;
    _deviceProfileGateCtx = null;
    return ctx;
}
window.consumeDeviceProfileGateCtx = consumeDeviceProfileGateCtx;

function handleLeadsRadarAction() {
    if (window.tg) {
        if (typeof window.tg.sendData === 'function') {
            window.tg.sendData('/leads');
            window.tg.close();
        } else {
            window.tg.close();
        }
    } else {
        alert('Leads radar action (/leads) triggered.');
    }
}

function openHandsFreeTestingWizard(projectId) {
    var project = myProjects.find(function (item) { return item.id === projectId; });
    fetchActiveGuaranteedOrders(false).then(function (orders) {
        var active = findActiveGuaranteedOrderForProject(project, orders);
        if (active) {
            focusGuaranteedTestOrder(active.id);
            return;
        }
        if (typeof window.showGuaranteedTestWizardStep1 === 'function') {
            window.showGuaranteedTestWizardStep1({ projectId: projectId });
            return;
        }
        if (typeof window.showGuaranteedTestOfferModal === 'function') {
            window.showGuaranteedTestOfferModal();
        }
    });
}

let _massInviteProjectId = null;
let _massInviteInterval = null;

function openMassInviteModal(projectId) {
    if (typeof assertOwnerCanTakeForeignTests === 'function' && !assertOwnerCanTakeForeignTests()) {
        return;
    }
    const project = myProjects.find((item) => item.id === projectId);
    if (!project) return;
    
    // Close Action Sheet first if open
    closeAttractTestersSheet();

    if (typeof isDeviceProfileComplete === 'function' && !isDeviceProfileComplete()) {
        openDeviceProfileRequiredModal({
            skippable: false,
            title: window.t('massInviteDeviceProfileRequiredTitle', {}, lang),
            text: window.t('massInviteDeviceProfileRequiredAlert', {}, lang),
            primaryLabel: window.t('massInviteDeviceProfileRequiredBtn', {}, lang),
            onSavedComplete: function() { openMassInviteModal(projectId); },
        });
        return;
    }

    if (project.is_setup_completed === false) {
        const title = window.t ? window.t('massInviteSetupIncompleteTitle', {}, lang) : 'Настройка не завершена';
        const message = window.t ? window.t('massInviteSetupIncompleteAlert', {}, lang) : 'Настройка не завершена. Для запуска массовой рассылки необходимо настроить доступ для тестеров.';
        const btnSetupText = window.t ? window.t('btnFinishSetup', {}, lang) : 'Завершить настройку';
        const btnCancelText = window.t ? window.t('btnCancel', {}, lang) : (lang === 'ru' ? 'Отмена' : 'Cancel');
        
        if (tg.showPopup) {
            tg.showPopup({
                title: title,
                message: message,
                buttons: [
                    { id: 'setup', type: 'default', text: btnSetupText },
                    { id: 'cancel', type: 'cancel', text: btnCancelText }
                ]
            }, function(buttonId) {
                if (buttonId === 'setup') {
                    openEditModal(projectId, { focusSetup: true });
                }
            });
        } else {
            const confirmed = confirm(message);
            if (confirmed) {
                openEditModal(projectId, { focusSetup: true });
            }
        }
        return;
    }
    
    _massInviteProjectId = projectId;
    const modal = document.getElementById('mass-invite-modal');
    if (!modal) return;
    
    renderMassInviteModalContent();
    modal.classList.add('active');
    if (typeof resumeMassInviteIfNeeded === 'function') {
        resumeMassInviteIfNeeded().catch(function () {});
    }

    // Refresh offer statuses from server, then re-render once.
    refreshMassInviteSessionQuietly(projectId).then(function() {
        if (_massInviteProjectId === projectId) renderMassInviteModalContent();
    }).catch(function() {});

    // Tick only timers — do not remount candidate cards every second.
    if (_massInviteInterval) clearInterval(_massInviteInterval);
    _massInviteInterval = setInterval(updateMassInviteModalTimers, 1000);
}

function closeMassInviteModal(event) {
    const modal = document.getElementById('mass-invite-modal');
    if (event && event.target !== modal && event.target !== document.getElementById('t-massInviteClose')) return;
    if (modal) modal.classList.remove('active');
    if (_massInviteInterval) {
        clearInterval(_massInviteInterval);
        _massInviteInterval = null;
    }
    _massInviteProjectId = null;
}

function _getMassInviteSessionForProject(projectId, project) {
    var session = null;
    if (typeof MassInviteSession !== 'undefined' && MassInviteSession.load) {
        session = MassInviteSession.load(projectId);
    }
    var currentRun = Math.max(1, Number(project && project.run_iteration || 1));
    var currentRunStartedAt = new Date(project && project.created_at || '');
    function applyRunContext(value) {
        if (!value) return value;
        var sentAt = new Date(value.sent_at || (project && project.last_mass_invite_at) || '');
        var predatesCurrentRun = !Number.isNaN(sentAt.getTime())
            && !Number.isNaN(currentRunStartedAt.getTime())
            && sentAt.getTime() < currentRunStartedAt.getTime();
        var hasExplicitRunContext = Number(value.v || 0) >= 2
            && Number(value.current_run_iteration || 0) > 0;
        if (!hasExplicitRunContext) {
            value.run_iteration = predatesCurrentRun ? 0 : currentRun;
        }
        value.current_run_iteration = currentRun;
        value.is_previous_run = !!value.sent_at && Number(value.run_iteration || currentRun) !== currentRun;
        return value;
    }
    if (session && Array.isArray(session.candidates) && session.candidates.length) {
        return applyRunContext(session);
    }
    // Soft fallback: project may know sent_count but not candidate list (pre-WOW blasts).
    var fallbackCount = Math.max(0, Number(project && project.last_mass_invite_sent_count || 0));
    if (!session && fallbackCount > 0 && project && project.last_mass_invite_at) {
        return applyRunContext({
            app_id: Number(projectId),
            sent_at: project.last_mass_invite_at,
            sent_count: fallbackCount,
            candidates: [],
            stats: { sent: fallbackCount, accepted: 0, rejected: 0, pending: 0, expired: 0, failed: 0 },
        });
    }
    return applyRunContext(session);
}

function updateMassInviteModalTimers() {
    if (!_massInviteProjectId) return;
    var project = myProjects.find(function(p) { return p.id === _massInviteProjectId; });
    if (!project) return;
    var meta = getProjectMassInviteMeta(project);

    var cooldownTimeEl = document.getElementById('mi-cooldown-time');
    if (cooldownTimeEl && meta.isCooldownActive) {
        cooldownTimeEl.textContent = formatMassInviteRemaining(meta.remainingMs);
    }

    var session = _getMassInviteSessionForProject(_massInviteProjectId, project);
    var responseEl = document.getElementById('mi-session-response-timer');
    if (responseEl && typeof MassInviteCards !== 'undefined' && MassInviteCards.formatResponseTimerText) {
        var text = MassInviteCards.formatResponseTimerText(session, lang);
        responseEl.textContent = text;
        var closed = window.t && text === window.t('massInviteSessionWindowClosed', {}, lang);
        responseEl.classList.toggle('is-done', !!closed || !text);
    }
    if (typeof MassInviteCards !== 'undefined' && MassInviteCards.tickWaitClocks) {
        MassInviteCards.tickWaitClocks(document.getElementById('mi-session-strip'));
    }
}

async function refreshMassInviteSessionQuietly(projectId) {
    if (!projectId) return null;
    if (typeof MassInviteSession === 'undefined' || !MassInviteSession.refreshFromServer) return null;
    if (typeof API_BASE === 'undefined' || typeof userId === 'undefined') return null;
    try {
        return await MassInviteSession.refreshFromServer(projectId, userId, API_BASE);
    } catch (e) {
        console.warn('Mass invite session refresh failed', e);
        return null;
    }
}

var _massInviteQuote = null;
var _massInviteQuoteLoading = false;
var _massInviteQuoteToken = 0;
var massInvitePlanCache = {};
var _massInviteInflightByProject = {};
var _massInviteDraftLimits = {};
var _massInviteSelectedCounts = {};
var _massInviteLimitSaving = false;
var MASS_INVITE_CACHE_TTL_MS = 90 * 1000;

function getCachedMassInvitePlan(projectId) {
    var entry = massInvitePlanCache[Number(projectId)];
    if (!entry || !entry.data) return null;
    return entry;
}

function isMassInvitePlanFresh(projectId) {
    var entry = getCachedMassInvitePlan(projectId);
    if (!entry) return false;
    return (Date.now() - Number(entry.fetchedAt || 0)) < MASS_INVITE_CACHE_TTL_MS;
}

function _recomputePlanWithLocalLimit(plan, limitMutual) {
    if (!plan) return plan;
    var active = Math.max(0, Number(plan.active_mutual_testers || 0));
    var limit = Math.max(1, Number(limitMutual || plan.limit_mutual || 12));
    var needed = Math.max(0, limit - active);
    var pool = Math.max(0, Number(plan.pool_size || 0));
    var free = Math.max(0, Number(plan.free_quota || 0));
    var recommended = (pool > 0 && needed > 0 && free > 0)
        ? Math.min(free, needed * 2, pool)
        : 0;
    plan.limit_mutual = limit;
    plan.needed_slots = needed;
    plan.recommended_count = recommended;
    return plan;
}

function massInviteExtraCost(paidCount) {
    var cost = 0;
    var count = Math.max(0, Number(paidCount) || 0);
    for (var index = 1; index <= count; index += 1) {
        cost += index <= 15 ? 4 : (index <= 35 ? 8 : 12);
    }
    return cost;
}

function _captureMassInviteAccordionState() {
    var state = {};
    ['mi-acc-quota', 'mi-acc-pool', 'mi-acc-slots', 'mi-session-details'].forEach(function(id) {
        var el = document.getElementById(id);
        if (el) state[id] = !!el.open;
    });
    return state;
}

function _restoreMassInviteAccordionState(state) {
    if (!state) return;
    Object.keys(state).forEach(function(id) {
        if (!state[id]) return;
        var el = document.getElementById(id);
        if (el) el.open = true;
    });
}

function syncMassInviteRecipientUi() {
    var projectId = Number(_massInviteProjectId || 0);
    var entry = getCachedMassInvitePlan(projectId);
    var quote = (entry && entry.data) || (_massInviteQuote && Number(_massInviteQuote.app_id) === projectId ? _massInviteQuote : null);
    var range = document.getElementById('mi-recipient-range');
    if (!quote) return;

    var pool = Math.max(0, Number(quote.pool_size || 0));
    var free = Math.max(0, Number(quote.free_quota || 0));
    var count = range ? Math.max(0, Number(range.value || 0)) : Math.max(0, Number(_massInviteSelectedCounts[projectId] != null ? _massInviteSelectedCounts[projectId] : (quote.recommended_count || 0)));
    if (pool <= 0) count = 0;
    _massInviteSelectedCounts[projectId] = count;

    var paid = Math.max(0, count - free);
    var cost = massInviteExtraCost(paid);

    var counterEl = document.getElementById('mi-recipient-counter');
    if (counterEl) {
        counterEl.textContent = window.t('massInviteRecipientsCounter', { selected: count, eligible: pool }, lang);
    }
    var heroSendVal = document.getElementById('mi-hero-send-val');
    if (heroSendVal) heroSendVal.textContent = String(count);
    var heroSendSub = document.getElementById('mi-hero-send-sub');
    if (heroSendSub) {
        heroSendSub.textContent = cost > 0
            ? window.t('massInviteHeroSendSubPaid', { cost: cost }, lang)
            : window.t('massInviteHeroSendSubFree', {}, lang);
    }
    var paidEl = document.getElementById('mi-paid-note');
    if (paidEl) {
        paidEl.hidden = paid <= 0;
        paidEl.textContent = paid > 0
            ? window.t('massInvitePaidBanner', { paid: paid, cost: cost }, lang)
            : '';
    }
    var btn = document.getElementById('mass-invite-btn');
    if (btn && !btn.getAttribute('data-hard-disabled')) {
        if (count <= 0 || pool <= 0) {
            btn.disabled = true;
            btn.classList.add('is-disabled');
            btn.textContent = window.t('massInviteUnavailableBtn', {}, lang);
        } else {
            btn.disabled = false;
            btn.classList.remove('is-disabled');
            btn.textContent = cost > 0
                ? window.t('massInviteLaunchPaidCountBtn', { count: count, cost: cost }, lang)
                : window.t('massInviteLaunchCountBtn', { count: count }, lang);
        }
    }
}

function toggleMassInvitePoolInfo() {
    var acc = document.getElementById('mi-acc-pool');
    if (acc) acc.open = !acc.open;
}

function openShowcaseFromMassInvite() {
    closeMassInviteModal();
    if (typeof switchTab === 'function') switchTab('market');
}

function currentMassInviteRecipientCount() {
    var range = document.getElementById('mi-recipient-range');
    if (range) return Math.max(0, Number(range.value || 0));
    var projectId = Number(_massInviteProjectId || 0);
    if (projectId && _massInviteSelectedCounts[projectId] != null) {
        return Math.max(0, Number(_massInviteSelectedCounts[projectId] || 0));
    }
    var entry = getCachedMassInvitePlan(projectId);
    var quote = (entry && entry.data) || _massInviteQuote;
    return Math.max(0, Number(quote && quote.recommended_count || 0));
}

async function fetchAndCacheMassInvitePlan(projectId, options) {
    var id = Number(projectId || 0);
    if (!id || typeof API_BASE === 'undefined') return null;
    var opts = options || {};
    if (!opts.force && _massInviteInflightByProject[id]) {
        return _massInviteInflightByProject[id];
    }
    var token = ++_massInviteQuoteToken;
    _massInviteQuoteLoading = true;
    var promise = (async function() {
        try {
            var response = await fetch(API_BASE + '/projects/' + id + '/mass_invite/plan', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(withInitData({include_live: window._massInviteIncludeLive !== false})),
            });
            var data = await response.json();
            if (!response.ok || !data || data.status !== 'success') {
                return null;
            }
            data.app_id = id;
            massInvitePlanCache[id] = {
                data: data,
                fetchedAt: Date.now(),
            };
            _massInviteQuote = data;
            if (_massInviteDraftLimits[id] == null && data.limit_mutual != null) {
                _massInviteDraftLimits[id] = Math.max(1, Number(data.limit_mutual || 12));
            }
            if (Number(_massInviteProjectId) === id) {
                var openState = _captureMassInviteAccordionState();
                renderMassInviteModalContent({ preserveAccordions: openState });
            }
            return data;
        } catch (error) {
            console.warn('Mass invite quote failed', error);
            return null;
        } finally {
            if (token === _massInviteQuoteToken) _massInviteQuoteLoading = false;
            delete _massInviteInflightByProject[id];
        }
    })();
    _massInviteInflightByProject[id] = promise;
    return promise;
}

function prefetchMassInvitePlan(projectId) {
    var id = Number(projectId || 0);
    if (!id) return null;
    if (isMassInvitePlanFresh(id)) return Promise.resolve(massInvitePlanCache[id].data);
    return fetchAndCacheMassInvitePlan(id, { silent: true });
}

async function loadMassInviteQuote(projectId, options) {
    return fetchAndCacheMassInvitePlan(projectId, options);
}

function adjustMassInviteLimitDraft(projectId, delta, exactValue) {
    var id = Number(projectId || 0);
    var project = (myProjects || []).find(function(item) { return Number(item.id) === id; });
    if (!project) return;
    var entry = getCachedMassInvitePlan(id);
    var quote = (entry && entry.data) || (_massInviteQuote && Number(_massInviteQuote.app_id) === id ? _massInviteQuote : null);
    var savedLimit = Math.max(1, Number((quote && quote.limit_mutual) || project.limit_mutual || 12));
    var active = Math.max(0, Number((quote && quote.active_mutual_testers) != null ? quote.active_mutual_testers : getProjectMassInviteMeta(project).activeMutualTesters || 0));
    var currentDraft = _massInviteDraftLimits[id] != null ? Number(_massInviteDraftLimits[id]) : savedLimit;
    var next = exactValue != null ? Number(exactValue) : (currentDraft + Number(delta || 0));
    var clamped = Math.max(Math.max(1, active), Math.min(100, next || 1));
    _massInviteDraftLimits[id] = clamped;

    var valEl = document.getElementById('mi-slot-draft-value');
    if (valEl) valEl.textContent = String(clamped);
    var minusBtn = document.getElementById('mi-slot-step-minus');
    if (minusBtn) minusBtn.disabled = clamped <= Math.max(1, active);
    var plusBtn = document.getElementById('mi-slot-step-plus');
    if (plusBtn) plusBtn.disabled = clamped >= 100;
    var recChip = document.getElementById('mi-slot-recommend-chip');
    if (recChip) recChip.hidden = !(clamped < 20 && active <= 20);
    var applyBtn = document.getElementById('mi-slot-apply-btn');
    if (applyBtn) {
        applyBtn.hidden = clamped === savedLimit;
        applyBtn.disabled = _massInviteLimitSaving || clamped === savedLimit;
    }
    var accSlots = document.getElementById('mi-acc-slots');
    if (accSlots && !accSlots.open) accSlots.open = true;
}

async function applyMassInviteLimitDraft(projectId) {
    var id = Number(projectId || 0);
    var project = (myProjects || []).find(function(item) { return Number(item.id) === id; });
    if (!project || _massInviteLimitSaving) return;
    var entry = getCachedMassInvitePlan(id);
    var quote = (entry && entry.data) || (_massInviteQuote && Number(_massInviteQuote.app_id) === id ? _massInviteQuote : null);
    var savedLimit = Math.max(1, Number((quote && quote.limit_mutual) || project.limit_mutual || 12));
    var active = Math.max(0, Number((quote && quote.active_mutual_testers) != null ? quote.active_mutual_testers : getProjectMassInviteMeta(project).activeMutualTesters || 0));
    var limit = Math.max(Math.max(1, active), Math.min(100, Number(_massInviteDraftLimits[id] != null ? _massInviteDraftLimits[id] : savedLimit)));
    if (limit === savedLimit) return;

    _massInviteLimitSaving = true;
    var applyBtn = document.getElementById('mi-slot-apply-btn');
    if (applyBtn) {
        applyBtn.disabled = true;
        applyBtn.textContent = window.t('massInviteSlotsSavingBtn', {}, lang);
    }
    try {
        var response = await fetch(API_BASE + '/projects/' + id, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(withInitData({ limit_mutual: limit })),
        });
        var data = await response.json();
        if (!response.ok || data.status !== 'success') {
            if (typeof showToast === 'function') showToast(getApiErrorMessage(data, 'loadError'));
            return;
        }
        project.limit_mutual = limit;
        _massInviteDraftLimits[id] = limit;
        if (quote) {
            _recomputePlanWithLocalLimit(quote, limit);
            delete _massInviteSelectedCounts[id];
        }
        var openState = _captureMassInviteAccordionState();
        openState['mi-acc-slots'] = true;
        renderMassInviteModalContent({ preserveAccordions: openState });
        if (typeof renderProjects === 'function') renderProjects(true);
        if (typeof showToast === 'function') {
            showToast(window.t('massInviteSlotsUpdatedToast', { limit: limit }, lang));
        }
        fetchAndCacheMassInvitePlan(id, { force: true, silent: true });
    } catch (error) {
        console.warn('Mass invite slot update failed', error);
        if (typeof showToast === 'function') showToast(getApiErrorMessage(error && error.message, 'networkError'));
    } finally {
        _massInviteLimitSaving = false;
        var currentBtn = document.getElementById('mi-slot-apply-btn');
        if (currentBtn) {
            currentBtn.disabled = false;
            currentBtn.textContent = window.t('massInviteSlotsUpdateBtn', {}, lang);
        }
    }
}

async function setMassInviteLimit(projectId, nextLimit) {
    adjustMassInviteLimitDraft(projectId, 0, nextLimit);
    await applyMassInviteLimitDraft(projectId);
}

function _resolveMassInviteReliabilityTier(senderQuota) {
    var sq = senderQuota || {};
    var isNewbie = sq.is_newbie !== false && sq.reliability_index == null;
    if (isNewbie) return { key: 'newbie', statusLabel: window.t('massInviteRelStatusNewbie', {}, lang), displayVal: window.t('massInviteRelStatusNewbie', {}, lang) };
    var idx = Math.round(Number(sq.reliability_index || 0));
    if (idx <= 0) return { key: 'zero', statusLabel: window.t('massInviteRelStatusZero', {}, lang), displayVal: '0% (' + window.t('massInviteRelStatusZero', {}, lang) + ')' };
    if (idx < 40) return { key: 'bad', statusLabel: window.t('massInviteRelStatusBad', {}, lang), displayVal: idx + '% (' + window.t('massInviteRelStatusBad', {}, lang) + ')' };
    if (idx < 65) return { key: 'basic', statusLabel: window.t('massInviteRelStatusBasic', {}, lang), displayVal: idx + '% (' + window.t('massInviteRelStatusBasic', {}, lang) + ')' };
    if (idx < 85) return { key: 'active', statusLabel: window.t('massInviteRelStatusActive', {}, lang), displayVal: idx + '% (' + window.t('massInviteRelStatusActive', {}, lang) + ')' };
    return { key: 'expert', statusLabel: window.t('massInviteRelStatusExpert', {}, lang), displayVal: idx + '% (' + window.t('massInviteRelStatusExpert', {}, lang) + ')' };
}

function renderMassInviteModalContent(renderOpts) {
    const modalBody = document.getElementById('mass-invite-modal-body');
    if (!modalBody || !_massInviteProjectId) return;

    const project = myProjects.find((p) => p.id === _massInviteProjectId);
    if (!project) return;
    const opts = renderOpts || {};
    const preservedAccordions = opts.preserveAccordions || _captureMassInviteAccordionState();

    const isIsolated = getProjectVisibilityMeta(project).mode === 'isolated';
    const massInviteMeta = getProjectMassInviteMeta(project);
    const session = _getMassInviteSessionForProject(project.id, project);

    const cachedEntry = getCachedMassInvitePlan(project.id);
    const quote = (cachedEntry && cachedEntry.data)
        || (_massInviteQuote && Number(_massInviteQuote.app_id) === Number(project.id) ? _massInviteQuote : null);

    if (!isIsolated && (!quote || !isMassInvitePlanFresh(project.id)) && !_massInviteInflightByProject[Number(project.id)]) {
        fetchAndCacheMassInvitePlan(project.id, { silent: !!quote });
    }

    const senderQuota = (quote && quote.sender_quota) || {};
    const activeSlots = quote && quote.active_mutual_testers != null
        ? Math.max(0, Number(quote.active_mutual_testers || 0))
        : massInviteMeta.activeMutualTesters;
    const savedLimitSlots = Math.max(1, Number((quote && quote.limit_mutual) || project.limit_mutual || 12));
    if (_massInviteDraftLimits[project.id] == null) {
        _massInviteDraftLimits[project.id] = savedLimitSlots;
    }
    const draftLimitSlots = Math.max(Math.max(1, activeSlots), Number(_massInviteDraftLimits[project.id] || savedLimitSlots));
    const neededSlots = Math.max(0, savedLimitSlots - activeSlots);
    const isSlotAvailable = massInviteMeta.isEligibleMode && neededSlots > 0;

    const poolSize = quote ? Math.max(0, Number(quote.pool_size || 0)) : 0;
    const freeQuota = quote ? Math.max(0, Number(quote.free_quota || 0)) : 24;
    const recommended = quote
        ? Math.max(0, Number(quote.recommended_count || 0))
        : Math.min(freeQuota, Math.max(0, neededSlots * 2));
    const sliderMax = poolSize;
    let selectedCount = 0;
    if (quote && sliderMax > 0 && neededSlots > 0) {
        if (_massInviteSelectedCounts[project.id] != null) {
            selectedCount = Math.max(1, Math.min(sliderMax, Number(_massInviteSelectedCounts[project.id]) || 1));
        } else {
            selectedCount = recommended > 0 ? recommended : 1;
        }
        _massInviteSelectedCounts[project.id] = selectedCount;
    }
    const paidExtra = Math.max(0, selectedCount - freeQuota);
    const paidCost = massInviteExtraCost(paidExtra);

    const poolMode = String((quote && quote.pool_mode) || senderQuota.pool_mode || 'priority');
    const karmaIcon = typeof window.karmaIconHtml === 'function'
        ? window.karmaIconHtml('karma-yin-icon--inline')
        : '☯️';
    const signed = function(value) {
        var number = Number(value || 0);
        return (number > 0 ? '+' : '') + String(number);
    };

    const baseVal = quote ? Number(senderQuota.base != null ? senderQuota.base : 24) : 24;
    const karmaModVal = quote ? Number(senderQuota.karma_mod || 0) : 0;
    const contribModVal = quote ? Number(senderQuota.contribution_mod || 0) : 0;
    const userKarmaVal = quote && senderQuota.karma != null ? Number(senderQuota.karma) : Number((window.App && window.App.userKarma) || 0);
    const userContribVal = quote && senderQuota.contribution_score != null ? Number(senderQuota.contribution_score) : 0;
    const relTier = _resolveMassInviteReliabilityTier(quote ? senderQuota : { is_newbie: true, reliability_index: null });

    const tierRows = [
        { key: 'newbie', label: window.t('massInviteTierNewbie', {}, lang), places: 24 },
        { key: 'zero', label: window.t('massInviteTierZero', {}, lang), places: 7 },
        { key: 'bad', label: window.t('massInviteTierBad', {}, lang), places: 12 },
        { key: 'basic', label: window.t('massInviteTierBasic', {}, lang), places: 18 },
        { key: 'active', label: window.t('massInviteTierActive', {}, lang), places: 24 },
        { key: 'expert', label: window.t('massInviteTierExpert', {}, lang), places: 32 },
    ].map(function(tier) {
        var isCurrent = tier.key === relTier.key;
        return `
            <div class="mi-tier-row${isCurrent ? ' is-current' : ''}">
                <span class="mi-tier-name"><span class="mi-tier-dot">${isCurrent ? '●' : '○'}</span>${window.escapeHTML(tier.label)}</span>
                <b class="mi-tier-places">${window.escapeHTML(window.t('massInviteTierPlaces', { count: tier.places }, lang))}</b>
            </div>
        `;
    }).join('');

    const heroEligibleDisplay = quote ? String(poolSize) : '…';
    const heroQuotaDisplay = quote ? String(freeQuota) : '…';
    const heroSendDisplay = quote ? String(selectedCount) : '…';
    const heroSendSub = !quote
        ? window.t('massInviteQuoteLoading', {}, lang)
        : (paidCost > 0
            ? window.t('massInviteHeroSendSubPaid', { cost: paidCost }, lang)
            : window.t('massInviteHeroSendSubFree', {}, lang));

    const heroQuotaLabelKey = !quote
        ? 'massInviteHeroQuotaLabelPending'
        : (relTier.key === 'newbie' ? 'massInviteHeroQuotaLabelAvailable' : 'massInviteHeroQuotaLabelEarned');
    const heroHtml = `
        <div class="mi-hero-grid">
            <div class="mi-hero-card">
                <div class="mi-hero-label">${window.escapeHTML(window.t('massInviteHeroEligibleLabel', {}, lang))}</div>
                <div class="mi-hero-value" id="mi-hero-eligible-val">${window.escapeHTML(heroEligibleDisplay)}</div>
                <div class="mi-hero-sub">${window.escapeHTML(window.t('massInviteHeroEligibleSub', {}, lang))}</div>
            </div>
            <div class="mi-hero-card">
                <div class="mi-hero-label">${window.escapeHTML(window.t(heroQuotaLabelKey, {}, lang))}</div>
                <div class="mi-hero-value" id="mi-hero-quota-val">${window.escapeHTML(heroQuotaDisplay)}</div>
                <div class="mi-hero-sub">${window.escapeHTML(window.t('massInviteHeroQuotaSub', {}, lang))}</div>
            </div>
            <div class="mi-hero-card is-accent">
                <div class="mi-hero-label">${window.escapeHTML(window.t('massInviteHeroSendLabel', {}, lang))}</div>
                <div class="mi-hero-value" id="mi-hero-send-val">${window.escapeHTML(heroSendDisplay)}</div>
                <div class="mi-hero-sub" id="mi-hero-send-sub">${window.escapeHTML(heroSendSub)}</div>
            </div>
        </div>
    `;

    let sliderBlockHtml = '';
    if (!isIsolated && isSlotAvailable) {
        const rangeDisabled = !quote || sliderMax <= 1;
        const rangeMin = sliderMax > 0 ? 1 : 0;
        const rangeMax = sliderMax > 0 ? sliderMax : 1;
        const rangeVal = sliderMax > 0 ? selectedCount : 0;
        const counterText = quote
            ? window.t('massInviteRecipientsCounter', { selected: selectedCount, eligible: poolSize }, lang)
            : '…';
        let subHintHtml = '';
        if (quote && poolSize === 0) {
            subHintHtml = `<div class="mi-slider-hint">${window.escapeHTML(window.t('massInviteNoPool', {}, lang))}</div>`;
        } else if (quote && poolSize === 1) {
            subHintHtml = `<div class="mi-slider-hint">${window.escapeHTML(window.t('massInviteSingleCandidateHint', {}, lang))}</div>`;
        }
        const zeroQuotaBanner = quote && freeQuota === 0
            ? `<div class="mi-zero-quota">${window.escapeHTML(window.t('massInviteZeroQuota', {}, lang))}</div>`
            : '';
        sliderBlockHtml = `
            <div class="mi-slider-card">
                <div class="mi-slider-head">
                    <label class="mi-recipient-label" for="mi-recipient-range">${window.escapeHTML(window.t('massInviteRecipientsTitle', {}, lang))}</label>
                    <b class="mi-recipient-counter" id="mi-recipient-counter">${window.escapeHTML(counterText)}</b>
                </div>
                <input id="mi-recipient-range" class="mi-recipient-range" type="range" min="${rangeMin}" max="${rangeMax}" value="${rangeVal}" ${rangeDisabled ? 'disabled' : ''} oninput="syncMassInviteRecipientUi()">
                <label class="mi-live-opt"><input type="checkbox" ${window._massInviteIncludeLive!==false?'checked':''} onchange="window._massInviteIncludeLive=this.checked;fetchAndCacheMassInvitePlan(${project.id},{force:true})"> ${window.escapeHTML(window.t('mkInviteLive',{},lang))}</label>
                ${subHintHtml}
                <div id="mi-paid-note" class="mi-paid-note" ${paidExtra > 0 ? '' : 'hidden'}>${paidExtra > 0 ? window.escapeHTML(window.t('massInvitePaidBanner', { paid: paidExtra, cost: paidCost }, lang)) : ''}</div>
                ${zeroQuotaBanner}
            </div>
        `;
    } else if (!isIsolated && !isSlotAvailable) {
        sliderBlockHtml = `<div class="mi-zero-quota">${window.escapeHTML(window.t('massInviteUnavailableNote', {}, lang))}</div>`;
    }

    const quotaTitleKey = !quote
        ? 'massInviteAccQuotaTitlePending'
        : (relTier.key === 'newbie' ? 'massInviteAccQuotaTitleAvailable' : 'massInviteAccQuotaTitleEarned');
    const quotaAccordionHtml = `
        <details class="mi-accordion" id="mi-acc-quota">
            <summary class="mi-accordion-summary mi-accordion-summary--stacked">
                <span class="mi-accordion-head-row">
                    <span class="mi-accordion-title">🛡 ${window.escapeHTML(window.t(quotaTitleKey, { count: quote ? freeQuota : '…' }, lang))}</span>
                    <span class="mi-accordion-chevron" aria-hidden="true">▾</span>
                </span>
                <span class="mi-accordion-chips">
                    <span class="mi-mini-chip">${window.escapeHTML(window.t('massInviteAccQuotaChipRel', { val: baseVal }, lang))}</span>
                    <span class="mi-mini-chip">${window.escapeHTML(window.t('massInviteAccQuotaChipKarma', { val: signed(karmaModVal) }, lang))}</span>
                    <span class="mi-mini-chip">${window.escapeHTML(window.t('massInviteAccQuotaChipContrib', { val: signed(contribModVal) }, lang))}</span>
                </span>
            </summary>
            <div class="mi-accordion-body">
                <div class="mi-quota-detail-list">
                    <div class="mi-quota-detail-row">
                        <div class="mi-quota-detail-main">🛡 ${window.escapeHTML(window.t('massInviteQuotaRowRel', { val: relTier.displayVal }, lang))}</div>
                        <b class="mi-quota-detail-val">${window.escapeHTML(window.t('massInviteQuotaRowRelTarget', { base: baseVal }, lang))}</b>
                    </div>
                    <div class="mi-quota-detail-row">
                        <div>
                            <div class="mi-quota-detail-main">${karmaIcon} ${window.escapeHTML(window.t('massInviteQuotaRowKarma', { val: (userKarmaVal > 0 ? '+' : '') + userKarmaVal }, lang))}</div>
                            <div class="mi-quota-detail-hint">${window.escapeHTML(window.t('massInviteQuotaRowKarmaHint', {}, lang))}</div>
                        </div>
                        <b class="mi-quota-detail-val">${window.escapeHTML(window.t('massInviteQuotaRowKarmaTarget', { mod: signed(karmaModVal) }, lang))}</b>
                    </div>
                    <div class="mi-quota-detail-row">
                        <div>
                            <div class="mi-quota-detail-main">⚡️ ${window.escapeHTML(window.t('massInviteQuotaRowContrib', { val: userContribVal }, lang))}</div>
                            <div class="mi-quota-detail-hint">${window.escapeHTML(window.t('massInviteQuotaRowContribHint', {}, lang))}</div>
                        </div>
                        <b class="mi-quota-detail-val">${window.escapeHTML(window.t('massInviteQuotaRowContribTarget', { mod: signed(contribModVal) }, lang))}</b>
                    </div>
                </div>
                <div class="mi-tier-table">
                    <div class="mi-tier-table-title">${window.escapeHTML(window.t('massInviteTierTableTitle', {}, lang))}</div>
                    ${tierRows}
                </div>
            </div>
        </details>
    `;

    const isPriorityPool = poolMode === 'priority';
    const poolSummaryLabel = isPriorityPool
        ? window.t('massInviteAccPoolPriority', {}, lang)
        : window.t('massInviteAccPoolBasic', {}, lang);
    const currentPoolBulletTitle = isPriorityPool
        ? window.t('massInvitePoolBulletCurrentPriorityTitle', {}, lang)
        : window.t('massInvitePoolBulletCurrentBasicTitle', {}, lang);
    const currentPoolBulletBody = isPriorityPool
        ? window.t('massInvitePoolBulletCurrentPriorityBody', {}, lang)
        : window.t('massInvitePoolBulletCurrentBasicBody', {}, lang);

    const poolAccordionHtml = `
        <details class="mi-accordion" id="mi-acc-pool">
            <summary class="mi-accordion-summary">
                <span class="mi-accordion-title">🎯 ${window.escapeHTML(poolSummaryLabel)}</span>
                <span class="mi-accordion-chips">
                    <span class="mi-info-mark" aria-hidden="true">ⓘ</span>
                    <span class="mi-accordion-chevron" aria-hidden="true">▾</span>
                </span>
            </summary>
            <div class="mi-accordion-body">
                <ul class="mi-pool-bullets">
                    <li><b>${window.escapeHTML(window.t('massInvitePoolBulletLiveTitle', {}, lang))}</b> ${window.escapeHTML(window.t('massInvitePoolBulletLiveBody', {}, lang))}</li>
                    <li><b>${window.escapeHTML(currentPoolBulletTitle)}</b> ${window.escapeHTML(currentPoolBulletBody)}</li>
                    <li><b>${window.escapeHTML(window.t('massInvitePoolBulletUpgradeTitle', {}, lang))}</b> ${window.escapeHTML(window.t('massInvitePoolBulletUpgradeBody', {}, lang))}</li>
                </ul>
            </div>
        </details>
    `;

    const isDirtyLimit = draftLimitSlots !== savedLimitSlots;
    const slotsAccordionHtml = `
        <details class="mi-accordion" id="mi-acc-slots">
            <summary class="mi-accordion-summary">
                <span class="mi-accordion-title">👥 ${window.escapeHTML(window.t('massInviteAccSlotsSummary', { active: activeSlots, limit: savedLimitSlots }, lang))}</span>
                <span class="mi-accordion-chips">
                    <span class="mi-slot-edit-pill">${window.escapeHTML(window.t('massInviteAccSlotsChangeBtn', {}, lang))} ▾</span>
                </span>
            </summary>
            <div class="mi-accordion-body">
                <div class="mi-slots-controls">
                    <button type="button" id="mi-slot-step-minus" class="mi-slot-step" onclick="adjustMassInviteLimitDraft(${project.id}, -1)" ${draftLimitSlots <= Math.max(1, activeSlots) ? 'disabled' : ''} aria-label="-">−</button>
                    <b class="mi-slot-value" id="mi-slot-draft-value">${draftLimitSlots}</b>
                    <button type="button" id="mi-slot-step-plus" class="mi-slot-step" onclick="adjustMassInviteLimitDraft(${project.id}, 1)" ${draftLimitSlots >= 100 ? 'disabled' : ''} aria-label="+">+</button>
                    <button type="button" id="mi-slot-recommend-chip" class="mi-slot-chip" onclick="adjustMassInviteLimitDraft(${project.id}, 0, 20)" ${(draftLimitSlots < 20 && activeSlots <= 20) ? '' : 'hidden'}>✨ ${window.escapeHTML(window.t('massInviteSlotsRecommend', {}, lang))}</button>
                    <button type="button" id="mi-slot-apply-btn" class="mi-slot-apply-btn" onclick="applyMassInviteLimitDraft(${project.id})" ${isDirtyLimit ? '' : 'hidden'}>${window.escapeHTML(window.t('massInviteSlotsUpdateBtn', {}, lang))}</button>
                </div>
                <div class="mi-slots-hint">${window.escapeHTML(window.t('massInviteSlotsHint', {}, lang))}</div>
            </div>
        </details>
    `;

    let launchBtnLabel = window.t('massInviteLaunchCountBtn', { count: selectedCount }, lang);
    let launchBtnClass = 'btn btn-primary mass-invite-btn';
    let launchBtnAttrs = `onclick="startMassInviteFromModal(${project.id})"`;

    if (isIsolated) {
        launchBtnLabel = window.t('inviteIsolationDisabledBtn', {}, lang);
        launchBtnClass = 'btn btn-secondary mass-invite-btn is-disabled';
        launchBtnAttrs = 'disabled data-hard-disabled="1"';
    } else if (!isSlotAvailable) {
        launchBtnLabel = window.t('massInviteUnavailableBtn', {}, lang);
        launchBtnClass = 'btn btn-secondary mass-invite-btn is-disabled';
        launchBtnAttrs = 'disabled data-hard-disabled="1"';
    } else if (massInviteMeta.isCooldownActive) {
        launchBtnClass = 'btn btn-secondary mass-invite-btn is-disabled';
        launchBtnAttrs = 'disabled data-hard-disabled="1"';
    } else if (!quote) {
        launchBtnLabel = window.t('massInviteCalculatingBtn', {}, lang);
        launchBtnClass = 'btn btn-secondary mass-invite-btn is-disabled';
        launchBtnAttrs = 'disabled data-hard-disabled="1"';
    } else if (poolSize <= 0 || selectedCount <= 0) {
        launchBtnLabel = window.t('massInviteUnavailableBtn', {}, lang);
        launchBtnClass = 'btn btn-secondary mass-invite-btn is-disabled';
        launchBtnAttrs = 'disabled';
    } else if (paidCost > 0) {
        launchBtnLabel = window.t('massInviteLaunchPaidCountBtn', { count: selectedCount, cost: paidCost }, lang);
    }

    let sessionBlockHtml = '';
    if (!isIsolated && typeof MassInviteCards !== 'undefined' && MassInviteCards.renderSessionBlock) {
        sessionBlockHtml = MassInviteCards.renderSessionBlock(session, {
            sourceAppId: project.id,
            lang: lang,
            fallbackSentCount: massInviteMeta.lastSentCount,
            open: !!preservedAccordions['mi-session-details'],
        });
    }

    let cooldownBlockHtml = '';
    if (!isIsolated && massInviteMeta.isCooldownActive) {
        const remainingTime = formatMassInviteRemaining(massInviteMeta.remainingMs);
        cooldownBlockHtml = `
            <div class="mass-invite-cooldown-container">
                <div class="mass-invite-timer" id="mi-cooldown-timer">
                    <span class="mass-invite-cooldown-label">${window.escapeHTML(window.t('massInviteCooldownRemainingLabel', {}, lang))}</span>
                    <span class="mass-invite-cooldown-time" id="mi-cooldown-time">${window.escapeHTML(remainingTime)}</span>
                </div>
                <div class="mass-invite-hint" style="font-size: 12px; color: var(--hint-color); margin-bottom: 12px;">
                    ${window.escapeHTML(window.t('massInviteCooldownManualHint', {}, lang))}
                </div>
                <button type="button" class="btn mass-invite-btn is-locked" style="width: 100%;" onclick="triggerResetCooldown(${project.id})">
                    ${window.escapeHTML(window.t('massInviteResetCostHint', {}, lang))}
                </button>
            </div>
        `;
    }

    const subtitleText = !isIsolated && !isSlotAvailable
        ? window.t('massInviteUnavailableNote', {}, lang)
        : window.t('massInviteModalSubtitle', {}, lang);

    modalBody.innerHTML = `
        <div class="mass-invite-card">
            <div class="mi-modal-subtitle">${window.escapeHTML(subtitleText)}</div>
            ${heroHtml}
            ${sliderBlockHtml}
            <div class="mi-accordions-stack">
                ${quotaAccordionHtml}
                ${poolAccordionHtml}
                ${slotsAccordionHtml}
            </div>
            ${cooldownBlockHtml}
            <div class="mi-actions-group">
                <button id="mass-invite-btn" class="${launchBtnClass}" style="width: 100%;" ${launchBtnAttrs}>${window.escapeHTML(launchBtnLabel)}</button>
                <button type="button" class="btn btn-secondary mi-showcase-btn" onclick="openShowcaseFromMassInvite()">${window.escapeHTML(window.t('massInviteOpenShowcaseBtn', {}, lang))}</button>
            </div>
            ${sessionBlockHtml}
        </div>
    `;
    _restoreMassInviteAccordionState(preservedAccordions);
    syncMassInviteRecipientUi();
}

async function triggerResetCooldown(projectId) {
    if (tg.HapticFeedback) tg.HapticFeedback.impactOccurred('light');
    var confirmed = await new Promise(function(resolve) {
        var message = window.t('massInviteResetConfirm', {}, lang);
        if (tg.showConfirm) {
            tg.showConfirm(message, function(ok) { resolve(!!ok); });
        } else {
            resolve(confirm(message));
        }
    });
    if (!confirmed) return;
    await window.resetMassInviteCooldown(projectId);
    renderMassInviteModalContent();
}

function toggleTestingDayInstructions() {
    const el = document.getElementById('testing-day-instructions');
    const btn = document.querySelector('.ppc-btn-howworks');
    if (!el) return;
    el.classList.toggle('expanded');
    if (btn) btn.classList.toggle('active');
}

window.openMassInviteModal = openMassInviteModal;
window.closeMassInviteModal = closeMassInviteModal;
window.triggerResetCooldown = triggerResetCooldown;
window.renderMassInviteModalContent = renderMassInviteModalContent;
window.updateMassInviteModalTimers = updateMassInviteModalTimers;
window.toggleTestingDayInstructions = toggleTestingDayInstructions;
window.syncMassInviteRecipientUi = syncMassInviteRecipientUi;
window.toggleMassInvitePoolInfo = toggleMassInvitePoolInfo;
window.openShowcaseFromMassInvite = openShowcaseFromMassInvite;
window.setMassInviteLimit = setMassInviteLimit;
window.adjustMassInviteLimitDraft = adjustMassInviteLimitDraft;
window.applyMassInviteLimitDraft = applyMassInviteLimitDraft;
window.prefetchMassInvitePlan = prefetchMassInvitePlan;
window.invalidateMassInvitePlanCache = function(projectId) {
    if (projectId != null) {
        delete massInvitePlanCache[Number(projectId)];
    } else {
        massInvitePlanCache = {};
    }
};
window.currentMassInviteRecipientCount = currentMassInviteRecipientCount;

async function dismissLeftTesterRow(appId, testerId) {
    var safeAppId = Number(appId || 0);
    var safeTesterId = Number(testerId || 0);
    if (safeAppId <= 0 || safeTesterId <= 0) return;
    try {
        var response = await fetch(API_BASE + '/projects/' + safeAppId + '/testers/' + safeTesterId + '/dismiss_left', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(withInitData({})),
        });
        var data = await response.json();
        if (!response.ok || data.status !== 'success') {
            showToast(getApiErrorMessage(data, 'loadError'));
            return;
        }
        if (typeof _removeLocalTesterFromProject === 'function') {
            _removeLocalTesterFromProject(safeAppId, safeTesterId);
        } else {
            var project = (myProjects || []).find(function(item) {
                return Number(item.id) === safeAppId;
            });
            if (project && Array.isArray(project.testers)) {
                project.testers = project.testers.filter(function(item) {
                    return Number(item.tester_id) !== safeTesterId;
                });
                if (typeof persistProjectsCacheSnapshot === 'function') {
                    persistProjectsCacheSnapshot();
                }
            }
        }
        if (window.tg && window.tg.HapticFeedback) {
            window.tg.HapticFeedback.notificationOccurred('success');
        }
        showToast(window.t('testerLeftSoftArchiveDone', {}, lang));
        if (typeof window.renderProjects === 'function') {
            window.renderProjects(true);
        }
    } catch (error) {
        console.error('Dismiss left tester error:', error);
        showToast(getApiErrorMessage(error && error.message, 'networkError'));
    }
}
window.dismissLeftTesterRow = dismissLeftTesterRow;

(function initProjectsScrollPerf() {
    var scrollEndTimer = null;
    var isProjectsScrolling = false;
    var deferredWork = new Map();

    function activeProjectsTab() {
        var tab = document.getElementById('tab-projects');
        return tab && tab.classList.contains('active') ? tab : null;
    }

    function flushDeferredWork() {
        if (!deferredWork.size) return;
        var work = Array.from(deferredWork.values());
        deferredWork.clear();
        window.requestAnimationFrame(function() {
            work.forEach(function(callback) {
                try { callback(); } catch (error) {
                    console.error('Deferred projects render failed:', error);
                }
            });
        });
    }

    function finishProjectsScrolling() {
        if (scrollEndTimer) {
            clearTimeout(scrollEndTimer);
            scrollEndTimer = null;
        }
        if (!isProjectsScrolling) return;
        isProjectsScrolling = false;
        var tab = document.getElementById('tab-projects');
        if (tab) tab.classList.remove('is-scrolling');
        flushDeferredWork();
    }

    function markProjectsScrolling() {
        var tab = activeProjectsTab();
        if (!tab) return;
        if (!isProjectsScrolling) {
            isProjectsScrolling = true;
            tab.classList.add('is-scrolling');
        }
        clearTimeout(scrollEndTimer);
        scrollEndTimer = setTimeout(finishProjectsScrolling, 140);
    }

    window.deferUntilProjectsScrollIdle = function(key, callback) {
        if (!isProjectsScrolling || !activeProjectsTab() || typeof callback !== 'function') return false;
        deferredWork.set(String(key || 'projects-work'), callback);
        return true;
    };
    window.isProjectsScrollActive = function() { return isProjectsScrolling; };
    window.addEventListener('scroll', markProjectsScrolling, { passive: true });
    if ('onscrollend' in window) {
        window.addEventListener('scrollend', finishProjectsScrolling, { passive: true });
    }
})();
