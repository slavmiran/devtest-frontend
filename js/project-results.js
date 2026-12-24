/* ==========================================================================
   Project Results & Coverage Mechanics (DevTestHub)
   ========================================================================== */

(function () {
    'use strict';

    function coverageUiIcon(kind, className) {
        var paths = {
            stack: '<path d="M8 3h11a2 2 0 0 1 2 2v12"/><rect x="3" y="7" width="14" height="14" rx="2"/><circle cx="7" cy="11" r="1"/><path d="m4 18 4-4 3 3 2-2 3 3"/>',
            image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="m4 17 5-5 4 4 3-3 4 4"/>',
            down: '<path d="m6 9 6 6 6-6"/>',
            right: '<path d="m9 6 6 6-6 6"/>',
            user: '<circle cx="12" cy="8" r="3"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',
            globe: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>'
        };
        return '<svg class="coverage-ui-icon' + (className ? ' ' + className : '') + '" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (paths[kind] || paths.image) + '</svg>';
    }

    /** Shared expand/collapse chevron (rotates via .is-expanded on the button). */
    function coverageExpandToggleIcon() {
        return '<svg class="coverage-expand-chevron" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg>';
    }

    function resolveCoverageTester(appId, testerId, shot, tester) {
        tester = tester || {};
        shot = shot || {};
        var username = String(tester.username || shot.tester_username || '').replace(/^@+/g, '').trim();
        var fullName = String(tester.full_name || tester.name || '').trim();
        var shotName = String(shot.tester_name || '').trim();
        if (!username && /^@?[A-Za-z0-9_]{5,32}$/.test(shotName)) username = shotName.replace(/^@/, '');
        else if (shotName && !/^Tester\s*#\d+$/i.test(shotName) && !/^\d{5,}$/.test(shotName) && !fullName) fullName = shotName;
        var roster = [];
        if (typeof window.myProjects !== 'undefined' && Array.isArray(window.myProjects)) roster = window.myProjects;
        if ((!username || !fullName) && testerId > 0 && roster.length) {
            for (var i = 0; i < roster.length; i++) {
                var project = roster[i];
                if (Number(project && (project.app_id || project.id) || 0) !== Number(appId)) continue;
                var testers = project.testers || [];
                for (var j = 0; j < testers.length; j++) {
                    var row = testers[j] || {};
                    if (Number(row.tester_id || row.id || row.user_id || 0) !== Number(testerId)) continue;
                    if (!username) username = String(row.username || '').replace(/^@+/g, '').trim();
                    if (!fullName) fullName = String(row.full_name || row.name || row.first_name || '').trim();
                    break;
                }
                break;
            }
        }
        var display = '';
        if (fullName && username && fullName.replace(/^@/, '') !== username) display = fullName;
        else if (username) display = '@' + username;
        else display = fullName;
        return { testerName: display, testerUsername: username, testerFullName: fullName };
    }

    function _getLang() {
        if (typeof window !== 'undefined') {
            if (window.currentLang) return window.currentLang;
            if (window.lang) return window.lang;
            try {
                var stored = localStorage.getItem('user_lang') || localStorage.getItem('lang');
                if (stored) return stored;
            } catch (e) {}
        }
        if (typeof currentLang !== 'undefined' && currentLang) return currentLang;
        if (typeof lang !== 'undefined' && lang) return lang;
        return 'ru';
    }

    // ── Local Seen State Management ──

    function _getSeenStorageKey(appId) {
        return 'results_seen_' + String(appId || 0);
    }

    function coverageTupleKey(model, version) {
        var major = String(version == null ? '' : version).match(/\d+/);
        return String(model || '').trim().toLowerCase() + '::' + (major ? major[0] : 'all');
    }

    function emptyResultsSeenState() {
        return { seen_tuples: [], seen_countries: [], seen_reports: [] };
    }

    function getProjectResultsSeenState(appId) {
        if (!appId) return emptyResultsSeenState();
        try {
            var raw = localStorage.getItem(_getSeenStorageKey(appId));
            if (!raw) return emptyResultsSeenState();
            var parsed = JSON.parse(raw);
            return {
                seen_tuples: Array.isArray(parsed.seen_tuples) ? parsed.seen_tuples : [],
                seen_countries: Array.isArray(parsed.seen_countries) ? parsed.seen_countries : [],
                seen_reports: Array.isArray(parsed.seen_reports)
                    ? parsed.seen_reports.map(Number).filter(function (id) { return id > 0; })
                    : []
            };
        } catch (e) {
            return emptyResultsSeenState();
        }
    }

    function saveProjectResultsSeenState(appId, state) {
        if (!appId) return;
        try {
            localStorage.setItem(_getSeenStorageKey(appId), JSON.stringify({
                seen_tuples: Array.isArray(state.seen_tuples) ? state.seen_tuples : [],
                seen_countries: Array.isArray(state.seen_countries) ? state.seen_countries : [],
                seen_reports: Array.isArray(state.seen_reports)
                    ? state.seen_reports.map(Number).filter(function (id) { return id > 0; })
                    : []
            }));
        } catch (e) {}
    }

    function markProjectCoverageSeen(appId, coverageSummaryOrData) {
        if (!appId || !coverageSummaryOrData) return;
        var current = getProjectResultsSeenState(appId);
        var originalSeenCount = current.seen_tuples.length + current.seen_countries.length;
        var seenTuplesMap = {};
        current.seen_tuples.forEach(function (t) {
            seenTuplesMap[coverageTupleKey(t[0], t[1])] = true;
        });
        var seenCountriesMap = {};
        current.seen_countries.forEach(function (c) {
            seenCountriesMap[String(c).toUpperCase()] = true;
        });

        // 1. From coverage tuples
        var tuples = coverageSummaryOrData.coverage_tuples;
        if (Array.isArray(tuples)) {
            tuples.forEach(function (t) {
                var key = coverageTupleKey(t[0], t[1]);
                if (!seenTuplesMap[key]) {
                    seenTuplesMap[key] = true;
                    current.seen_tuples.push(t);
                }
            });
        }

        // 2. From models list (if full coverage payload)
        if (Array.isArray(coverageSummaryOrData.models)) {
            coverageSummaryOrData.models.forEach(function (m) {
                var mKey = m.model_key || (m.model_name || '').toLowerCase();
                var versions = (m.android_major_versions || []).length ? m.android_major_versions : (m.android_versions || []);
                (versions.length ? versions : [null]).forEach(function (v) {
                    var key = coverageTupleKey(mKey, v);
                    if (!seenTuplesMap[key]) {
                        seenTuplesMap[key] = true;
                        current.seen_tuples.push([mKey, v]);
                    }
                });
            });
        }

        // 3. From countries list
        var countries = coverageSummaryOrData.countries_list;
        if (Array.isArray(countries)) {
            countries.forEach(function (c) {
                var cUpper = String(c).toUpperCase();
                if (!seenCountriesMap[cUpper]) {
                    seenCountriesMap[cUpper] = true;
                    current.seen_countries.push(cUpper);
                }
            });
        }
        if (Array.isArray(coverageSummaryOrData.countries)) {
            coverageSummaryOrData.countries.forEach(function (c) {
                if (c && c.code && c.code !== 'unknown') {
                    var cUpper = String(c.code).toUpperCase();
                    if (!seenCountriesMap[cUpper]) {
                        seenCountriesMap[cUpper] = true;
                        current.seen_countries.push(cUpper);
                    }
                }
            });
        }

        saveProjectResultsSeenState(appId, current);
        if (originalSeenCount === current.seen_tuples.length + current.seen_countries.length) return;

        refreshProjectResultsCard(appId);
    }

    function refreshProjectResultsCard(appId) {
        // Refresh Results blocks on visible project card
        var card = document.getElementById('project-card-' + appId);
        if (card) {
            // Completed/moderation projects live in the archive, not myProjects.
            var prj = (window.myProjects || []).concat(window.archivedProjects || []).find(function (p) {
                return Number(p.app_id || p.id) === Number(appId);
            });
            if (prj) {
                var expandedBlock = card.querySelector('.pc-results-block-slot');
                if (expandedBlock && !expandedBlock.hasAttribute('data-lws-results-deferred')) {
                    expandedBlock.innerHTML = buildProjectResultsBlock(prj);
                }
                var collapsedBlock = card.querySelector('.pc-results-collapsed-slot');
                if (collapsedBlock) {
                    collapsedBlock.innerHTML = buildProjectResultsCollapsed(prj);
                }
                if (card.classList.contains('lws-card')) window.LiveProjectWorkspace.sync(card, prj);
            }
        }
    }

    function getProjectCoverageUnseenCounts(project) {
        var appId = Number(project.app_id || project.id || 0);
        var summary = project.results_summary || {};
        var seen = getProjectResultsSeenState(appId);

        var seenTuplesMap = {};
        seen.seen_tuples.forEach(function (t) {
            seenTuplesMap[coverageTupleKey(t[0], t[1])] = true;
        });
        var seenCountriesMap = {};
        seen.seen_countries.forEach(function (c) {
            seenCountriesMap[String(c).toUpperCase()] = true;
        });

        var currentTuples = Array.isArray(summary.coverage_tuples) ? summary.coverage_tuples : [];
        var unseenCoverageCount = 0;
        currentTuples.forEach(function (t) {
            var key = coverageTupleKey(t[0], t[1]);
            if (!seenTuplesMap[key]) {
                unseenCoverageCount++;
            }
        });

        var currentCountries = Array.isArray(summary.countries_list) ? summary.countries_list : [];
        var unseenCountriesCount = 0;
        currentCountries.forEach(function (c) {
            var cUpper = String(c).toUpperCase();
            if (!seenCountriesMap[cUpper]) {
                unseenCountriesCount++;
            }
        });

        var newBugs = Number(project.bugs_new_count != null ? project.bugs_new_count : (summary.bugs_new_count || 0));
        var newIdeas = Number(project.ideas_new_count != null ? project.ideas_new_count : (summary.ideas_new_count || 0));
        var newReviews = Number(project.reviews_new_count != null ? project.reviews_new_count : (summary.reviews_new_count || 0));
        var seenReports = {};
        seen.seen_reports.forEach(function (id) { seenReports[Number(id)] = true; });
        function unseenReportCount(list) {
            var count = 0;
            (Array.isArray(list) ? list : []).forEach(function (report) {
                var id = Number(report && report.id || 0);
                if (id > 0 && !seenReports[id]) count++;
            });
            return count;
        }
        var newText = unseenReportCount(summary.text_reports);
        var newVideo = unseenReportCount(summary.video_reports);

        var newImpressions=Math.max(0,Number(project.impressions_new_count||0));
        var totalNew = newImpressions + unseenCoverageCount + unseenCountriesCount + newBugs + newIdeas + newReviews + newText + newVideo;

        return {
            newCoverage: unseenCoverageCount,
            newCountries: unseenCountriesCount,
            newBugs: newBugs,
            newIdeas: newIdeas,
            newReviews: newReviews,
            newImpressions: newImpressions,
            newText: newText,
            newVideo: newVideo,
            hasNew: totalNew > 0
        };
    }

    function resultsReports(summary, kind) {
        var list = kind === 'video' ? summary.video_reports : summary.text_reports;
        return Array.isArray(list) ? list.filter(function (report) { return Number(report && report.id || 0) > 0; }) : [];
    }

    function chooseResultsReport(appId, reports) {
        var seen = {};
        getProjectResultsSeenState(appId).seen_reports.forEach(function (id) { seen[Number(id)] = true; });
        var unseen = reports.filter(function (report) { return !seen[Number(report.id)]; });
        if (unseen.length) return unseen[0];
        return reports.length ? reports[reports.length - 1] : null;
    }

    function markResultsReportSeen(appId, proofId) {
        var id = Number(proofId || 0);
        if (!appId || id <= 0) return;
        var current = getProjectResultsSeenState(appId);
        if (current.seen_reports.indexOf(id) >= 0) return;
        current.seen_reports.push(id);
        saveProjectResultsSeenState(appId, current);
        refreshProjectResultsCard(appId);
    }

    function openProjectResultsReport(appId, proofId, imageCount, testerId, kind, onlyUnseen) {
        var id = Number(proofId || 0);
        var filter = kind === 'video' ? 'video' : 'text';
        if (id > 0) {
            // Open the viewer in this turn. Seen-state refresh happens after the
            // slide is on screen, so the tile count does not drop before the gallery.
            openContinuousCoverageGallery(appId, {
                initialProofId: id,
                initialMediaIndex: 0,
                onlyText: filter === 'text',
                onlyVideo: filter === 'video',
                onlyUnseenReports: !!onlyUnseen
            });
            return;
        }
        openProjectCoverage(appId, 'models', { modelFilter: filter });
    }

    // ── Pluralization and Format Helpers ──

    function formatPluralRu(n, one, few, many) {
        n = Math.abs(n) % 100;
        var n1 = n % 10;
        if (n > 10 && n < 20) return many;
        if (n1 > 1 && n1 < 5) return few;
        if (n1 === 1) return one;
        return many;
    }

    function formatCalmSummary(summary, lang) {
        var parts = [];
        var mCount = Number(summary.models_count || 0);
        if (mCount > 0) {
            var mWord = lang === 'ru'
                ? formatPluralRu(mCount, 'модель', 'модели', 'моделей')
                : (mCount === 1 ? 'model' : 'models');
            parts.push(mCount + ' ' + mWord);
        }
        if (summary.android_range) {
            parts.push(summary.android_range);
        }
        var cCount = Number(summary.countries_count || 0);
        if (cCount > 0) {
            var cWord = lang === 'ru'
                ? formatPluralRu(cCount, 'страна', 'страны', 'стран')
                : (cCount === 1 ? 'country' : 'countries');
            parts.push(cCount + ' ' + cWord);
        }
        return parts.join(' · ');
    }

    // ── Card Results Block Builder (Expanded Card) ──

    function resultTile(ind,isLastNew,totalWord) {
        var hasNew = ind.newCount > 0;
        var isZero = !hasNew && ind.totalCount === 0;

        var valClass = 'pc-results-tile__val';
        if (hasNew) valClass += ' is-new is-accent';
        else if (isZero) valClass += ' is-zero';

        var valText = hasNew ? ('+' + ind.newCount) : String(ind.value == null ? ind.totalCount : ind.value);
        var detailText = hasNew ? (ind.totalCount + ' ' + totalWord) : String(ind.detail || '');
        var subHtml = detailText
            ? ('<span class="pc-results-tile__sub">' + window.escapeHTML(detailText) + '</span>')
            : '<span class="pc-results-tile__sub" aria-hidden="true">&nbsp;</span>';

        return (
            '<button type="button" class="pc-results-tile pc-results-tile--' + ind.key + ' pc-results-chip--' + ind.type + (isZero ? ' is-zero' : '') + (hasNew ? ' has-new' : '') + (isLastNew ? ' is-new-group-end' : '') + '" ' +
                'onclick="event.stopPropagation(); ' + ind.action + '" ' +
                'title="' + window.escapeHTML(ind.title) + '" ' +
                'aria-label="' + window.escapeHTML(ind.title + ': ' + valText) + '">' +
                '<span class="pc-results-tile__icon-wrap">' + ind.iconSvg + '</span>' +
                '<span class="pc-results-tile__copy">' +
                    '<span class="pc-results-tile__main">' +
                        '<span class="' + valClass + '">' + window.escapeHTML(valText) + '</span>' +
                        '<span class="pc-results-tile__label">' + window.escapeHTML(ind.label) + '</span>' +
                    '</span>' +
                    subHtml +
                '</span>' +
            '</button>'
        );
    }

    function buildProjectResultsBlock(project) {
        var lang = _getLang();
        var appId = Number(project.app_id || project.id || 0);
        var summary = project.results_summary || {};
        var unseen = getProjectCoverageUnseenCounts(project);

        var modelsTotal = Number(summary.models_count || 0);
        var countriesTotal = Number(summary.countries_count || 0);
        var bugsTotal = Number(project.bugs_total_count || summary.bugs_total_count || project.bugs_count || summary.bugs_count || 0);
        var ideasTotal = Number(project.ideas_total_count || summary.ideas_total_count || project.ideas_count || summary.ideas_count || 0);
        var reviewsTotal = Number(project.reviews_total_count || summary.reviews_total_count || project.reviews_count || summary.reviews_count || 0);

        var newModels = Number(unseen.newCoverage || 0);
        var newCountries = Number(unseen.newCountries || 0);
        var newBugs = Number(unseen.newBugs || 0);
        var newIdeas = Number(unseen.newIdeas || 0);
        var newReviews = Number(unseen.newReviews || 0);
        var textReports = resultsReports(summary, 'text');
        var videoReports = resultsReports(summary, 'video');
        var newText = Number(unseen.newText || 0);
        var newVideo = Number(unseen.newVideo || 0);
        var textReport = chooseResultsReport(appId, textReports);
        var videoReport = chooseResultsReport(appId, videoReports);

        var totalWord = window.t('pcResultsTotalShort', {}, lang) || (lang === 'ru' ? 'всего' : 'total');
        var resolvedPhase = typeof resolvePipelineProjectPhase === 'function'
            ? resolvePipelineProjectPhase(project)
            : String(project.phase || '');
        var isModerationCard = String(resolvedPhase || '').toLowerCase() === 'moderation';
        var resultsTitle = project.phase === 'live' ? window.t('lpcResultsTitle', {}, lang) : isModerationCard
            ? (lang === 'ru' ? 'Результаты' : 'Results')
            : (lang === 'ru' ? 'Результаты тестирования' : 'Testing results');
        var resultsSubtitle = project.phase === 'live'
            ? window.t('lpcResultsScope', {}, lang)
            : (lang === 'ru' ? 'Покрытие и полезные находки' : 'Coverage and useful findings');
        var overviewLabel = lang === 'ru' ? 'Сводка' : 'Overview';
        var allFeedbackLabel = window.t('pcResultsAllFeedback', {}, lang);
        var feedbackTotal = Number(project.feedback_total_count || 0);
        var feedbackNew = Number(project.feedback_new_count || 0);
        var screenshotsCount = Number(summary.screenshots_count || 0);
        var checkinsCount = Number(summary.checkins_count || project.checkins_count || 0);
        if (!checkinsCount && Array.isArray(project.testers)) {
            checkinsCount = project.testers.reduce(function (total, tester) {
                return total + Number(tester && tester.checkins_count || 0);
            }, 0);
        }
        var screenshotsShortLabel = window.t('pcResultsScreenshotsShort', {}, lang);
        var checkinsShortLabel = window.t('pcResultsCheckinsShort', {}, lang);
        var evidenceHtml = (screenshotsCount > 0 || checkinsCount > 0)
            ? '<div class="pc-results-evidence-summary" aria-label="' + window.escapeHTML(
                screenshotsCount + ' ' + screenshotsShortLabel + ' · ' + checkinsCount + ' ' + checkinsShortLabel
            ) + '">' +
                '<span class="pc-results-evidence-summary__item" title="' + window.escapeHTML(screenshotsShortLabel) + '">' +
                    '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"></rect><circle cx="9" cy="10" r="2"></circle><path d="m20 15-3.2-3.2a1.7 1.7 0 0 0-2.4 0L7 19"></path></svg>' +
                    '<strong>' + screenshotsCount + '</strong><span>' + window.escapeHTML(screenshotsShortLabel) + '</span>' +
                '</span>' +
                '<span class="pc-results-evidence-summary__item" title="' + window.escapeHTML(checkinsShortLabel) + '">' +
                    '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3v3M17 3v3M4 9h16"></path><rect x="4" y="5" width="16" height="15" rx="2.5"></rect><path d="m8.5 14 2.1 2.1 4.9-5"></path></svg>' +
                    '<strong>' + checkinsCount + '</strong><span>' + window.escapeHTML(checkinsShortLabel) + '</span>' +
                '</span>' +
            '</div>'
            : '';

        var indicators = [
            {
                key: 'models',
                type: 'coverage',
                iconSvg: '<svg class="pc-results-tile__glyph" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"></rect><line x1="12" y1="18" x2="12.01" y2="18"></line></svg>',
                label: window.t('pcResultsModels', {}, lang) || (lang === 'ru' ? 'Модели' : 'Models'),
                newCount: newModels,
                totalCount: modelsTotal,
                detail: summary.android_range || '',
                title: window.t('pcResultsChipCoverageTitle', {}, lang) || 'Модели устройств',
                action: (newModels > 0)
                    ? ('openContinuousCoverageGallery(' + appId + ', { onlyNew: true });')
                    : ('openProjectCoverage(' + appId + ', \'models\');')
            },
            {
                key: 'bugs',
                type: 'bug',
                iconSvg: '<svg class="pc-results-tile__glyph" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2l1.88 1.88M16 2l-1.88 1.88M9 7.13v-1a3.003 3.003 0 1 1 6 0v1"></path><path d="M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6z"></path><path d="M12 20v-9M6.53 9C4.6 8.8 3 7.1 3 5M6 13H2M3 21c0-2.1 1.7-3.9 3.8-4M17.47 9c1.93-.2 3.53-1.9 3.53-4M18 13h4M21 21c0-2.1-1.7-3.9-3.8-4"></path></svg>',
                label: window.t('pcResultsBug', {}, lang) || (lang === 'ru' ? 'Баг' : 'Bug'),
                newCount: newBugs,
                totalCount: bugsTotal,
                detail: '',
                title: window.t('pcResultsChipBugsTitle', {}, lang) || 'Баги',
                action: 'openProjectResultsFeedback(' + appId + ', \'bug\', 0, ' + (newBugs > 0) + ');'
            },
            {
                key: 'ideas',
                type: 'idea',
                iconSvg: '<svg class="pc-results-tile__glyph" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6"></path><path d="M10 22h4"></path><path d="M15.09 14c.18-1 .65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8a6 6 0 0 0-12 0c0 1.3.5 2.5 1.5 3.5.76.76 1.23 1.5 1.41 2.5"></path></svg>',
                label: window.t('pcResultsIdea', {}, lang) || (lang === 'ru' ? 'Идеи' : 'Ideas'),
                newCount: newIdeas,
                totalCount: ideasTotal,
                detail: '',
                title: window.t('pcResultsChipIdeasTitle', {}, lang) || 'Идеи и рекомендации',
                action: 'openProjectResultsFeedback(' + appId + ', \'idea\', 0, ' + (newIdeas > 0) + ');'
            },
            {
                key: 'reviews',
                type: 'review',
                iconSvg: '<svg class="pc-results-tile__glyph" viewBox="0 0 24 24" width="16" height="16" fill="currentColor" stroke="none" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"></path></svg>',
                label: window.t('pcResultsReview', {}, lang) || (lang === 'ru' ? 'Отзыв' : 'Review'),
                newCount: newReviews,
                totalCount: reviewsTotal,
                detail: '',
                title: window.t('pcResultsChipReviewsTitle', {}, lang) || 'Отзывы Google Play',
                action: 'openProjectResultsFeedback(' + appId + ', \'google_play\', 0, ' + (newReviews > 0) + ');'
            },
            {
                key: 'text',
                type: 'text',
                iconSvg: '<svg class="pc-results-tile__glyph" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"></path><path d="M14 3v5h5"></path><path d="M8 13h8M8 17h5"></path></svg>',
                label: window.t('pcResultsText', {}, lang) || (lang === 'ru' ? 'Коммент.' : 'Comment'),
                newCount: newText,
                totalCount: textReports.length,
                detail: '',
                title: window.t('pcResultsChipTextTitle', {}, lang) || (lang === 'ru' ? 'Отчёты с комментарием' : 'Reports with comments'),
                action: textReport
                    ? ('openProjectResultsReport(' + appId + ', ' + Number(textReport.id) + ', ' + Number(textReport.image_count || 1) + ', ' + Number(textReport.tester_id || 0) + ', \'text\', ' + (newText > 0) + ');')
                    : ('openProjectCoverage(' + appId + ', \'models\', { modelFilter: \'text\' });')
            },
            {
                key: 'video',
                type: 'video',
                iconSvg: '<svg class="pc-results-tile__glyph" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"></rect><path d="m10 9 6 3-6 3z"></path></svg>',
                label: window.t('pcResultsVideo', {}, lang) || (lang === 'ru' ? 'Видео' : 'Video'),
                newCount: newVideo,
                totalCount: videoReports.length,
                detail: '',
                title: window.t('pcResultsChipVideoTitle', {}, lang) || (lang === 'ru' ? 'Отчёты с видео' : 'Reports with video'),
                action: videoReport
                    ? ('openProjectResultsReport(' + appId + ', ' + Number(videoReport.id) + ', ' + Number(videoReport.image_count || 1) + ', ' + Number(videoReport.tester_id || 0) + ', \'video\', ' + (newVideo > 0) + ');')
                    : ('openProjectCoverage(' + appId + ', \'models\', { modelFilter: \'video\' });')
            },
            {
                key: 'countries',
                type: 'country',
                iconSvg: '<svg class="pc-results-tile__glyph" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>',
                label: window.t('pcResultsCountry', {}, lang) || (lang === 'ru' ? 'Страна' : 'Country'),
                newCount: newCountries,
                totalCount: countriesTotal,
                detail: (Array.isArray(summary.countries_list) ? summary.countries_list.slice(0, 3).join(' · ') : ''),
                title: window.t('pcResultsChipCountryTitle', {}, lang) || 'Страны тестирования',
                action: 'openProjectCoverage(' + appId + ', \'countries\');'
            }
        ];

        if (project.phase === 'live' || summary.scenarios_count) indicators.push({key:'scenarios',type:'scenario',iconSvg:'🎮',label:window.t('lrScenarios',{},lang),newCount:0,totalCount:Number(summary.scenarios_count||0),detail:'',title:window.t('lrScenarios',{},lang),action:'openProjectResultsFeedback('+appId+', \'scenario\', 0, false);'});
        var experience=project.phase==='live'&&window.LiveProjectMetrics?LiveProjectMetrics.experienceIndicator(project):null;
        if(experience)indicators.push(experience);
        var visibleIndicators = indicators.map(function (ind, index) {
            ind._baseOrder = index;
            return ind;
        }).filter(function (ind) {
            return ind.always || Number(ind.newCount || 0) > 0 || Number(ind.totalCount || 0) > 0;
        }).sort(function (a, b) {
            var aNew = Number(a.newCount || 0) > 0 ? 1 : 0;
            var bNew = Number(b.newCount || 0) > 0 ? 1 : 0;
            if (aNew !== bNew) return bNew - aNew;
            return a._baseOrder - b._baseOrder;
        });
        var newTileCount = visibleIndicators.filter(function (ind) { return Number(ind.newCount || 0) > 0; }).length;
        var hasGroupSplit = newTileCount > 0 && newTileCount < visibleIndicators.length;
        var tileCount=visibleIndicators.length;
        var resultsOverflow = tileCount > 4 || !!experience && tileCount>1;
        var resultsRow = !resultsOverflow && tileCount > 0 && tileCount <= 3;
        var resultsTrio = !resultsOverflow && tileCount === 3;
        var tilesHtml = visibleIndicators.map(function (ind, index) {
            var tile=resultTile(ind,hasGroupSplit && index===newTileCount-1,totalWord);
            return ind.key==='experience'?'<div data-live-experience="'+appId+'">'+tile+'</div>':tile;
        }).join('');

        return (
            '<section class="pc-results-card' + (project.phase === 'live' ? ' pc-results-card--live' : '') + '" data-app-id="' + appId + '" aria-label="' + window.escapeHTML(resultsTitle) + '">' +
                '<div class="pc-results-header">' +
                    '<span class="pc-results-header__copy" onclick="event.stopPropagation(); openProjectCoverage(' + appId + ');" role="button" tabindex="0" title="' + window.escapeHTML(resultsTitle) + '">' +
                        '<span class="pc-results-title">' + window.escapeHTML(resultsTitle) + '</span>' +
                        '<span class="pc-results-subtitle">' + window.escapeHTML(resultsSubtitle) + '</span>' +
                    '</span>' +
                    '<button type="button" class="pc-results-feedback-link pc-results-feedback-link--header" onclick="event.stopPropagation(); openProjectFeedback(' + appId + ', false, { preferUnprocessed: false, typeFilter: \'all\' });">' +
                        '<span>' + window.escapeHTML(allFeedbackLabel) + '</span>' +
                        (feedbackNew > 0 ? '<span class="pc-results-feedback-link__badge is-new">+' + feedbackNew + '</span>' : (feedbackTotal > 0 ? '<span class="pc-results-feedback-link__badge">' + feedbackTotal + '</span>' : '')) +
                        '<span class="pc-results-feedback-link__arrow" aria-hidden="true">›</span>' +
                    '</button>' +
                '</div>' +
                '<div class="pc-results-grid' + (tileCount ? '' : ' is-empty') + (resultsRow ? ' is-row' : '') + (resultsTrio ? ' is-trio' : '') + (resultsOverflow ? ' is-overflow has-more' : '') + '" style="--pc-result-count:' + Math.max(1, tileCount) + '"' + (resultsOverflow ? ' onscroll="pcSyncResultsStripMask(this)"' : '') + '>' +
                    (tilesHtml || '<button type="button" class="pc-results-grid__empty" onclick="event.stopPropagation(); openProjectCoverage(' + appId + ');">' +
                        '<span>' + window.escapeHTML(lang === 'ru' ? 'Данные появятся после первых отчётов' : 'Data will appear after the first reports') + '</span>' +
                        '<span aria-hidden="true">→</span></button>') +
                '</div>' +
                '<div class="pc-results-footer">' +
                    evidenceHtml +
                    '<button type="button" class="pc-results-header__action pc-results-overview-link" onclick="event.stopPropagation(); openProjectCoverage(' + appId + ');">' +
                        '<span>' + window.escapeHTML(overviewLabel) + '</span>' +
                        '<svg class="pc-results-header__chevron" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"></polyline></svg>' +
                    '</button>' +
                '</div>' +
            '</section>'
        );
    }

    // ── Collapsed Card Results Builder (Ultra-compact) ──

    function resultMiniIcon(key) {
        var paths = {
            models: '<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M11 18h2"/>',
            countries: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
            bugs: '<path d="M9 7V5.5a3 3 0 0 1 6 0V7M8 4 6.5 2.5M16 4l1.5-1.5M6 10H3M21 10h-3M6 15H3M21 15h-3"/><rect x="6" y="7" width="12" height="13" rx="6"/><path d="M12 8v11"/>',
            ideas: '<path d="M9 18h6"/><path d="M10 21.2h4"/><path d="M15.09 14c.18-1 .65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8a6 6 0 0 0-12 0c0 1.3.5 2.5 1.5 3.5.76.76 1.23 1.5 1.41 2.5"/>',
            reviews: '<path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z"/>',
            text: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M8 13h8M8 17h5"/>',
            video: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 6 3-6 3z"/>',
        };
        return '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (paths[key] || paths.models) + '</svg>';
    }

    function resultCollapsedMetric(key, value, newCount, label) {
        var countStr = newCount > 0 ? '+' + Number(newCount) : Number(value || 0);
        return '<span class="pc-results-collapsed__metric is-' + key + (newCount > 0 ? ' has-new' : '') + '">' +
            resultMiniIcon(key) +
            '<span class="pc-results-collapsed__metric-label">' + window.escapeHTML(label) + '</span>' +
            '<strong>' + window.escapeHTML(countStr) + '</strong>' +
        '</span>';
    }

    function buildProjectResultsCollapsed(project) {
        if (!project) return '';
        var lang = _getLang();
        var appId = Number(project.app_id || project.id || 0);
        var summary = project.results_summary || {};
        var modelsCount = Number(summary.models_count || 0);
        var countriesCount = Number(summary.countries_count || 0);
        var collapsedTitle = lang === 'ru' ? 'Итоги' : 'Results';
        var openLabel = lang === 'ru' ? 'Открыть сводку' : 'Open overview';
        var unseen = getProjectCoverageUnseenCounts(project);
        var metrics = [
            { key: 'models', count: modelsCount, newCount: unseen.newCoverage, label: window.t('pcResultsModels', {}, lang) },
            { key: 'bugs', count: Number(project.bugs_total_count || summary.bugs_total_count || project.bugs_count || summary.bugs_count || 0), newCount: unseen.newBugs, label: window.t('pcResultsBugs', {}, lang) },
            { key: 'ideas', count: Number(project.ideas_total_count || summary.ideas_total_count || project.ideas_count || summary.ideas_count || 0), newCount: unseen.newIdeas, label: window.t('pcResultsIdea', {}, lang) },
            { key: 'reviews', count: Number(project.reviews_total_count || summary.reviews_total_count || project.reviews_count || summary.reviews_count || 0), newCount: unseen.newReviews, label: window.t('pcResultsReviews', {}, lang) },
            { key: 'text', count: resultsReports(summary, 'text').length, newCount: unseen.newText, label: window.t('pcResultsText', {}, lang) || (lang === 'ru' ? 'Коммент.' : 'Comment') },
            { key: 'video', count: resultsReports(summary, 'video').length, newCount: unseen.newVideo, label: window.t('pcResultsVideo', {}, lang) || (lang === 'ru' ? 'Видео' : 'Video') },
            { key: 'countries', count: countriesCount, newCount: unseen.newCountries, label: window.t('pcResultsCountries', {}, lang) }
        ];

        if(project.phase==='live')metrics.push({key:'reviews',count:Number(project.impressions_total_count)||0,newCount:unseen.newImpressions,label:window.t('lcardExperience',{},lang)});

        // Collapsed mode: if no новинки, do NOT display the block at all.
        // If there are новинки, display ONLY the section(s) in which there is a новинка.
        var visibleMetrics = metrics.filter(function (metric) { return metric.newCount > 0; });
        if (!visibleMetrics.length) {
            return '';
        }

        var metricHtml = visibleMetrics.map(function (metric) {
            return resultCollapsedMetric(metric.key, metric.count, metric.newCount, metric.label);
        }).join('');
        var metricSummary = visibleMetrics.map(function (metric) {
            return metric.label + ': +' + metric.newCount;
        }).join(', ');
        return (
            '<button type="button" class="pc-results-collapsed pc-results-collapsed--badges" onclick="event.stopPropagation(); openProjectCoverage(' + appId + ');" aria-label="' + window.escapeHTML(openLabel + ': ' + metricSummary) + '">' +
                '<span class="pc-results-collapsed__label">' + window.escapeHTML(collapsedTitle) + '</span>' +
                '<span class="pc-results-collapsed__metrics">' + metricHtml + '</span>' +
                '<span class="pc-results-collapsed__arrow" aria-hidden="true">›</span>' +
            '</button>'
        );
    }

    // ── Open Feedback filtered from Results block ──

    function openProjectResultsFeedback(appId, typeFilter, feedbackId, hasNewInCategory) {
        if (typeof window.openProjectFeedback === 'function') {
            window.openProjectFeedback(appId, false, {
                preferUnprocessed: hasNewInCategory === true,
                typeFilter: typeFilter,
                focusFeedbackId: Number(feedbackId || 0) || undefined
            });
        }
    }

    // ── Full Coverage Screen State & Modal ──

    var _activeCoverageAppId = 0;
    var _activeCoverageScope = 'current';
    var _activeCoverageTab = 'overview';
    var _coverageCountryObserver = null;
    var _activeCoverageModelFilter = 'all';
    var _activeCoverageCountries = new Set();
    var _isCountryFilterExpanded = false;
    var _activeCoverageAndroid = 0;
    var _activeCoverageData = null;
    var _expandedModelKeys = {};
    var _coverageMemoryCache = {}; // key: appId + ':' + scope -> { data: ..., timestamp: ... }
    var _activeBrandFilter = 'all';
    var _isBrandFilterExpanded = false;

    // ── Screenshot UI Defects & Tagging Helpers ──

    function getProjectScreenshotDefects(appId) {
        if (!appId) return {};
        try {
            var raw = localStorage.getItem('pc_screenshot_defects_' + appId);
            return raw ? JSON.parse(raw) : {};
        } catch (e) {
            return {};
        }
    }

    function saveProjectScreenshotDefects(appId, map) {
        if (!appId) return;
        try {
            localStorage.setItem('pc_screenshot_defects_' + appId, JSON.stringify(map || {}));
        } catch (e) {}
    }

    function isScreenshotDefect(appId, proofId, mediaIndex) {
        var defects = getProjectScreenshotDefects(appId);
        var key = String(proofId) + '_' + String(mediaIndex || 0);
        return !!defects[key];
    }

    function coverageMediaDefectId(item) {
        return item && item.media_source === 'feedback'
            ? 'feedback-' + Number(item.feedback_id || 0)
            : Number(item && item.id || 0);
    }

    // A series can contain a defect on any slide, not only on its cover.
    function coverageSeriesDefectIndices(appId, series) {
        var items = series.media_items && series.media_items.length
            ? series.media_items : Array.from({ length: Math.max(1, Number(series.image_count || 1)) });
        var map = getProjectScreenshotDefects(appId);
        var id = coverageMediaDefectId(series);
        return items.map(function (item, index) {
            return item && item.media_index != null ? Number(item.media_index) : index;
        }).filter(function (index) { return !!map[String(id) + '_' + index]; });
    }

    function toggleScreenshotDefect(appId, proofId, mediaIndex) {
        var defects = getProjectScreenshotDefects(appId);
        var key = String(proofId) + '_' + String(mediaIndex || 0);
        if (defects[key]) {
            delete defects[key];
        } else {
            defects[key] = true;
        }
        saveProjectScreenshotDefects(appId, defects);
        return !!defects[key];
    }

    function getProjectDefectsCount(appId, covData) {
        if (!appId || !covData || !Array.isArray(covData.models)) return 0;
        var count = 0;
        covData.models.forEach(function (m) {
            (m.screenshots || []).forEach(function (s) {
                count += coverageSeriesDefectIndices(appId, s).length;
            });
        });
        return count;
    }

    function tagCoverageNewModels(appId, covData) {
        if (!covData || !Array.isArray(covData.models)) return;
        var seenState = getProjectResultsSeenState(appId);
        var seenTuplesMap = {};
        (seenState.seen_tuples || []).forEach(function (t) {
            seenTuplesMap[coverageTupleKey(t[0], t[1])] = true;
        });
        covData.models.forEach(function (m) {
            var mKey = String(m.model_key || m.model_name || '');
            var versions = (m.android_major_versions || []).length ? m.android_major_versions : (m.android_versions || []);
            var isNew = false;
            if (versions.length > 0) {
                isNew = versions.some(function (v) { return !seenTuplesMap[coverageTupleKey(mKey, v)]; });
            } else {
                isNew = !seenTuplesMap[coverageTupleKey(mKey, null)];
            }
            m.is_new = isNew;
        });
    }

    function _getCoverageMediaUrl(fileIdOrPath) {
        if (!fileIdOrPath || typeof fileIdOrPath !== 'string') return '';
        var trimmed = fileIdOrPath.trim();
        if (!trimmed) return '';
        if (trimmed.indexOf('blob:') === 0 || /^https?:\/\//i.test(trimmed)) return trimmed;

        var apiBase = (window.App && window.App.API_BASE) || window.API_BASE || (typeof API_BASE !== 'undefined' ? API_BASE : '');
        var cleanBase = String(apiBase || '').trim().replace(/\/+$/, '');
        if (!cleanBase) cleanBase = '/api';

        var fileId = trimmed;
        var marker = 'telegram-media/';
        var idx = fileId.indexOf(marker);
        if (idx >= 0) {
            fileId = fileId.slice(idx + marker.length).replace(/^\/+/, '');
        } else {
            fileId = fileId.replace(/^\/+/, '');
        }

        if (/\/api$/i.test(cleanBase)) {
            return cleanBase + '/telegram-media/' + encodeURIComponent(fileId);
        }
        return cleanBase + '/api/telegram-media/' + encodeURIComponent(fileId);
    }

    async function fetchProjectCoverage(appId, scope) {
        var queryScope = (scope === 'all') ? 'all' : 'current';
        var apiBase = (window.App && window.App.API_BASE) || window.API_BASE || (typeof API_BASE !== 'undefined' ? API_BASE : '');
        var cleanBase = String(apiBase || '').trim().replace(/\/+$/, '');
        if (!cleanBase) {
            cleanBase = '/api';
        }
        var url = cleanBase + '/projects/' + Number(appId) + '/coverage?scope=' + encodeURIComponent(queryScope);

        var initData = typeof window.getTelegramInitDataRaw === 'function'
            ? window.getTelegramInitDataRaw()
            : ((typeof getTelegramInitDataRaw === 'function')
                ? getTelegramInitDataRaw()
                : ((window.tg && window.tg.initData) || (window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData) || ''));

        var headers = {
            'Accept': 'application/json'
        };
        if (initData) {
            headers['X-Telegram-Init-Data'] = initData;
        }

        var response;
        if (typeof fetchWithRetry === 'function') {
            response = await fetchWithRetry(url, { headers: headers, timeoutMs: 15000 }, 1);
        } else {
            response = await fetch(url, { headers: headers });
        }

        if (!response.ok) {
            var errorDetail = '';
            try {
                var errJson = await response.json();
                errorDetail = (errJson && (errJson.detail || errJson.message || errJson.code)) || '';
            } catch (_) {}
            throw new Error((errorDetail ? errorDetail + ' ' : '') + '(HTTP ' + response.status + ')');
        }

        var data = await response.json();
        if (data.status !== 'ok' || !data.coverage) {
            throw new Error(data.message || data.detail || 'Invalid coverage response');
        }
        return data.coverage;
    }

    async function openProjectCoverage(appId, initialTab, options) {
        var targetAppId = Number(appId || 0);
        if (targetAppId <= 0) return;
        if (targetAppId !== _activeCoverageAppId) {
            _activeCoverageScope = 'current';
            _activeBrandFilter = 'all';
            _isBrandFilterExpanded = false;
            _activeCoverageModelFilter = 'all';
            _activeCoverageCountries.clear();
            _isCountryFilterExpanded = false;
            _activeCoverageAndroid = 0;
        }
        if (options && options.modelFilter) {
            _activeCoverageModelFilter = String(options.modelFilter);
            window._activeCoverageModelFilter = _activeCoverageModelFilter;
        }
        _activeCoverageAppId = targetAppId;
        if (typeof window !== 'undefined') {
            window._activeCoverageAppId = targetAppId;
        }

        if (initialTab && (initialTab === 'overview' || initialTab === 'countries' || initialTab === 'android' || initialTab === 'models')) {
            _activeCoverageTab = initialTab;
            if (initialTab === 'countries') _activeCoverageScope = 'all';
        } else {
            _activeCoverageTab = 'overview';
        }
        if (options && (options.scope === 'current' || options.scope === 'all')) {
            _activeCoverageScope = options.scope;
        }

        var modal = document.getElementById('project-coverage-modal');
        var body = document.getElementById('project-coverage-body');
        if (!modal || !body) return;

        modal.classList.add('active');
        if (typeof syncTelegramBackButton === 'function') syncTelegramBackButton();

        function applyNewModelFocus(container) {
            if (!options || !options.focusNewModel || !container) return;
            setTimeout(function () {
                var firstNewCard = container.querySelector('.coverage-device-card.is-new-model');
                if (!firstNewCard) return;
                var modelKey = firstNewCard.id ? firstNewCard.id.replace(/^cov-model-/, '') : '';
                if (modelKey) expandCoverageModelCard(modelKey, true);
                firstNewCard = document.getElementById('cov-model-' + modelKey) || firstNewCard;
                firstNewCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
                firstNewCard.classList.add('is-new-highlight');
                setTimeout(function () {
                    firstNewCard.classList.remove('is-new-highlight');
                }, 3200);
            }, 80);
        }

        function focusCountriesOnce(container) {
            if (initialTab !== 'countries' || !container) return;
            var scroller = container.querySelector('.coverage-body');
            var target = container.querySelector('.coverage-cockpit-countries');
            if (!scroller || !target) return;
            var offset = target.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
            scroller.scrollTop += offset - Math.min(scroller.clientHeight * 0.3, 120);
        }

        var cacheKey = String(_activeCoverageAppId) + ':' + String(_activeCoverageScope);
        var cached = _coverageMemoryCache[cacheKey];
        var forceReload = !!(options && options.forceReload);

        if (cached && cached.data) {
            tagCoverageNewModels(_activeCoverageAppId, cached.data);
            _activeCoverageData = cached.data;
            renderCoverageScreen(body, cached.data);
            focusCountriesOnce(body);
            applyNewModelFocus(body);

            var ageMs = Date.now() - (cached.timestamp || 0);
            if (ageMs < 60000 && !forceReload) {
                return;
            }

            // Stale-While-Revalidate: background refresh without flicker
            fetchProjectCoverage(_activeCoverageAppId, _activeCoverageScope).then(function (fresh) {
                _coverageMemoryCache[cacheKey] = { data: fresh, timestamp: Date.now() };
                if (_activeCoverageAppId === targetAppId) {
                    tagCoverageNewModels(_activeCoverageAppId, fresh);
                    _activeCoverageData = fresh;
                    renderCoverageScreen(body, fresh);
                }
            }).catch(function (e) {
                console.warn('Background coverage revalidation failed:', e);
            });
            return;
        }

        renderCoverageLoading(body);

        try {
            var coverage = await fetchProjectCoverage(_activeCoverageAppId, _activeCoverageScope);
            _coverageMemoryCache[cacheKey] = { data: coverage, timestamp: Date.now() };
            tagCoverageNewModels(_activeCoverageAppId, coverage);
            _activeCoverageData = coverage;
            renderCoverageScreen(body, coverage);
            focusCountriesOnce(body);
            applyNewModelFocus(body);
        } catch (err) {
            console.error('Failed to load project coverage:', err);
            renderCoverageError(body, err);
        }
    }

    function closeProjectCoverageModal(event) {
        if (event && event.target && event.target !== document.getElementById('project-coverage-modal')) return;
        var modal = document.getElementById('project-coverage-modal');
        if (modal) modal.classList.remove('active');
        if (_coverageCountryObserver) {
            _coverageCountryObserver.disconnect();
            _coverageCountryObserver = null;
        }
        if (typeof syncTelegramBackButton === 'function') syncTelegramBackButton();
    }

    function renderCoverageLoading(container) {
        var lang = _getLang();
        container.innerHTML = (
            '<div class="coverage-header">' +
                '<div class="coverage-header__top">' +
                    '<div class="coverage-header__brand">' +
                        '<button type="button" class="coverage-header__back-btn" onclick="closeProjectCoverageModal()" aria-label="' + window.escapeHTML(window.t('coverageBackBtnAria', {}, lang) || (lang === 'ru' ? 'Назад' : 'Back')) + '">←</button>' +
                        '<div class="coverage-header__title-wrap">' +
                            '<div class="coverage-header__title">' + window.escapeHTML(window.t('coverageDevicesScreensTitle', {}, lang) || 'Устройства и экраны') + '</div>' +
                            '<div class="coverage-header__subtitle">' + window.escapeHTML(window.t('coverageLoading', {}, lang) || 'Загрузка…') + '</div>' +
                        '</div>' +
                    '</div>' +
                '</div>' +
            '</div>' +
            '<div class="coverage-body">' +
                '<div class="coverage-skeleton">' +
                    '<div class="coverage-skeleton-card"></div>' +
                    '<div class="coverage-skeleton-card"></div>' +
                    '<div class="coverage-skeleton-card"></div>' +
                '</div>' +
            '</div>'
        );
    }

    function renderCoverageError(container, error) {
        var lang = _getLang();
        var errMsg = error && (error.message || error.statusText || String(error));
        container.innerHTML = (
            '<div class="coverage-body"><div class="coverage-header">' +
                '<div class="coverage-header__top">' +
                    '<div class="coverage-header__brand">' +
                        '<button type="button" class="coverage-header__back-btn" onclick="closeProjectCoverageModal()" aria-label="' + window.escapeHTML(window.t('coverageBackBtnAria', {}, lang) || (lang === 'ru' ? 'Назад' : 'Back')) + '">←</button>' +
                        '<div class="coverage-header__title-wrap">' +
                            '<div class="coverage-header__title">' + window.escapeHTML(window.t('coverageDevicesScreensTitle', {}, lang) || 'Устройства и экраны') + '</div>' +
                        '</div>' +
                    '</div>' +
                '</div>' +
            '</div>' +
            '<div class="coverage-error-state">' +
                '<div style="font-size: 32px; margin-bottom: 12px;">⚠️</div>' +
                '<div style="font-size: 15px; font-weight: 600; color: #f87171; margin-bottom: 8px;">' +
                    window.escapeHTML(window.t('coverageLoadError', {}, lang) || 'Не удалось загрузить данные покрытия') +
                '</div>' +
                (errMsg ? '<div style="font-size: 12px; color: #94a3b8; margin-bottom: 16px; word-break: break-all;">' + window.escapeHTML(errMsg) + '</div>' : '') +
                '<button type="button" class="btn btn-secondary" onclick="openProjectCoverage(' + _activeCoverageAppId + ', null, {forceReload: true})">' +
                    window.escapeHTML(window.t('coverageRetry', {}, lang) || 'Повторить') +
                '</button>' +
            '</div></div>'
        );
    }

    // ── Device Brand Extractor & Stack Aggregator ──

    function extractDeviceBrand(modelName) {
        if (!modelName || typeof modelName !== 'string') return 'Other';
        var clean = modelName.trim();
        if (!clean) return 'Other';

        if (/^samsung|^galaxy\b/i.test(clean)) return 'Samsung';
        if (/^xiaomi/i.test(clean)) return 'Xiaomi';
        if (/^redmi/i.test(clean)) return 'Redmi';
        if (/^poco\b/i.test(clean)) return 'Poco';
        if (/^google|^pixel\b/i.test(clean)) return 'Google';
        if (/^oneplus/i.test(clean)) return 'OnePlus';
        if (/^realme/i.test(clean)) return 'Realme';
        if (/^huawei/i.test(clean)) return 'Huawei';
        if (/^honor/i.test(clean)) return 'Honor';
        if (/^oppo/i.test(clean)) return 'Oppo';
        if (/^vivo\b|^iqoo\b/i.test(clean)) return 'Vivo';
        if (/^motorola|^moto\b/i.test(clean)) return 'Motorola';
        if (/^sony|^xperia\b/i.test(clean)) return 'Sony';
        if (/^asus|^rog\b/i.test(clean)) return 'Asus';
        if (/^nothing/i.test(clean)) return 'Nothing';
        if (/^infinix/i.test(clean)) return 'Infinix';
        if (/^tecno/i.test(clean)) return 'Tecno';
        if (/^zte|^nubia\b/i.test(clean)) return 'ZTE';

        var firstWord = clean.split(/\s+/)[0];
        if (firstWord && firstWord.length > 1) {
            return firstWord.charAt(0).toUpperCase() + firstWord.slice(1);
        }
        return 'Other';
    }

    function aggregateModelStacks(modelsList) {
        if (!Array.isArray(modelsList)) return [];
        var map = {};
        var order = [];
        modelsList.forEach(function (m) {
            if (!m || !m.model_name) return;
            var key = String(m.model_key || m.model_name).trim().toLowerCase();
            if (!map[key]) {
                map[key] = {
                    model_name: m.model_name,
                    model_key: m.model_key || key,
                    brand: m.brand || extractDeviceBrand(m.model_name),
                    android_versions: [],
                    android_major_versions: [],
                    testers: [],
                    screenshots: [],
                    screenshots_count: 0,
                    bugs_count: 0,
                    ideas_count: 0,
                    reviews_count: 0,
                    feedback_items: [],
                    iterations: [],
                    in_current_iteration: !!m.in_current_iteration,
                    is_new: !!m.is_new
                };
                order.push(key);
            }
            var entry = map[key];
            if (m.in_current_iteration) entry.in_current_iteration = true;
            if (m.is_new) entry.is_new = true;
            entry.bugs_count += Number(m.bugs_count || 0);
            entry.ideas_count += Number(m.ideas_count || 0);
            entry.reviews_count += Number(m.reviews_count || 0);

            (m.iterations || []).forEach(function (it) {
                if (entry.iterations.indexOf(it) < 0) entry.iterations.push(it);
            });

            (m.testers || []).forEach(function (t) {
                if (!t) return;
                var tid = Number(t.tester_id || 0);
                var existingT = entry.testers.find(function (x) { return Number(x.tester_id || 0) === tid; });
                if (!existingT) {
                    entry.testers.push(t);
                }
            });

            (m.screenshots || []).forEach(function (s) {
                if (!s) return;
                var sid = coverageMediaDefectId(s);
                var existingS = entry.screenshots.find(function (x) { return coverageMediaDefectId(x) === sid; });
                if (!existingS) {
                    entry.screenshots.push(s);
                }
            });
            entry.screenshots_count = entry.screenshots.length
                ? entry.screenshots.reduce(function (total, shot) { return total + Math.max(1, Number(shot.image_count || 1)); }, 0)
                : Number(m.screenshots_count || 0);

            (m.feedback_items || []).forEach(function (fb) {
                if (!fb) return;
                var fbid = Number(fb.id || 0);
                var existingFb = entry.feedback_items.find(function (x) { return Number(x.id || 0) === fbid; });
                if (!existingFb) {
                    entry.feedback_items.push(fb);
                }
            });

            (m.android_versions || []).forEach(function (v) {
                if (entry.android_versions.indexOf(v) < 0) entry.android_versions.push(v);
            });
            (m.android_major_versions || []).forEach(function (v) {
                var major = Number(v);
                if (major > 0 && entry.android_major_versions.indexOf(major) < 0) entry.android_major_versions.push(major);
            });
        });

        return order.map(function (k) { return map[k]; });
    }

    // ── Summary Cockpit (Google Play Overview) ──

    var ANDROID_PALETTE = ['#38bdf8', '#3b82f6', '#6366f1', '#8b5cf6', '#a855f7', '#ec4899', '#f43f5e', '#f59e0b', '#10b981', '#14b8a6'];

    function renderCoverageCockpit(data, lang) {
        var versions = data.android_versions || [];
        var countries = (data.countries || []).filter(function (c) { return c && c.code && c.code !== 'unknown'; });

        var segmentsHtml = versions.map(function (v, idx) {
            var color = ANDROID_PALETTE[idx % ANDROID_PALETTE.length];
            var pct = Math.max(0, Math.min(100, Number(v.percentage || 0)));
            if (pct <= 0) return '';
            var label = (v.version || ('Android ' + v.major_version)) + ': ' + pct + '% (' + (v.testers_count || 0) + ')';
            return '<div class="coverage-android-segment" style="width:' + pct + '%; background-color:' + color + ';" title="' + window.escapeHTML(label) + '"></div>';
        }).join('');

        var chipsHtml = versions.map(function (v, idx) {
            var color = ANDROID_PALETTE[idx % ANDROID_PALETTE.length];
            var major = v.major_version || String(v.version || '').replace(/^Android\s*/i, '');
            var count = Number(v.testers_count || (v.models && v.models.length) || 0);
            var active = Number(_activeCoverageAndroid) === Number(major);
            return '<button type="button" class="coverage-cockpit-chip' + (active ? ' is-active' : '') + '" style="--chip-accent:' + color + ';" aria-pressed="' + active + '" onclick="selectCoverageAndroid(' + Number(major || 0) + ')">' +
                '<strong style="color:' + color + ';">' + androidIconSvg('coverage-cockpit-chip__android') + window.escapeHTML(major) + ':</strong> ' + v.percentage + '% ' +
                '<span class="coverage-cockpit-chip__count">(' + count + ')</span>' +
            '</button>';
        }).join('');

        var countriesLineHtml = '';
        if (countries.length > 0) {
            var seenCountries = getProjectResultsSeenState(_activeCoverageAppId).seen_countries.map(function (code) { return String(code).toUpperCase(); });
            var hasNewCountries = false;
            var countryPills = countries.map(function (c) {
                var cName = (lang === 'ru' ? c.name_ru : c.name) || c.code;
                var isNew = seenCountries.indexOf(String(c.code).toUpperCase()) < 0;
                var active = _activeCoverageCountries.has(String(c.code).toUpperCase());
                hasNewCountries = hasNewCountries || isNew;
                return '<button type="button" class="coverage-country-pill' + (isNew ? ' is-new-country' : '') + (active ? ' is-active' : '') + '" data-country="' + window.escapeHTML(c.code) + '" aria-pressed="' + active + '" onclick="selectCoverageCountry(this.getAttribute(\'data-country\'))" title="' + window.escapeHTML(cName) + '">' +
                    '<span class="coverage-country-flag" aria-hidden="true">' + (c.flag || '🌐') + '</span> ' +
                    '<strong>' + window.escapeHTML(cName) + '</strong>' +
                    (isNew ? '<small>' + window.escapeHTML(window.t('coverageCountryNew', {}, lang)) + '</small>' : '') +
                '</button>';
            }).join('<span class="coverage-country-sep">·</span>');

            var cCount = Number((data.stats && data.stats.countries_count) || countries.length);
            var cWord = lang === 'ru'
                ? formatPluralRu(cCount, 'страна', 'страны', 'стран')
                : (cCount === 1 ? 'country' : 'countries');
            // Only offer expand when there is more than one country; overflow sync may still hide it.
            var countryExpandHtml = countries.length > 1
                ? ('<button type="button" class="brand-filter-expand-btn coverage-country-expand' + (_isCountryFilterExpanded ? ' is-expanded' : '') + '" aria-expanded="' + (_isCountryFilterExpanded ? 'true' : 'false') + '" aria-label="' + window.escapeHTML(window.t(_isCountryFilterExpanded ? 'coverageCountriesCollapse' : 'coverageCountriesExpand', {}, lang)) + '" onclick="toggleCoverageCountryFilter()">' + coverageExpandToggleIcon() + '</button>')
                : '';

            countriesLineHtml = (
                '<div class="coverage-cockpit-countries' + (_isCountryFilterExpanded ? ' is-expanded' : '') + '">' +
                    '<div class="coverage-cockpit-countries__list">' + countryPills + '</div>' +
                    '<span class="coverage-cockpit-countries__badge">🌐 ' + cCount + ' ' + window.escapeHTML(cWord) + '</span>' +
                    countryExpandHtml +
                '</div>' +
                (hasNewCountries ? '<div class="coverage-countries-help">' + window.escapeHTML(window.t('coverageCountrySeenHint', {}, lang)) + '<button type="button" class="coverage-mark-all-seen" onclick="markCoverageCountryViewed()">' + window.escapeHTML(window.t('coverageCountriesMarkAll', {}, lang)) + '</button></div>' : '')
            );
        }

        if (!segmentsHtml && !chipsHtml && !countriesLineHtml) return '';

        return (
            '<div class="coverage-cockpit">' +
                (segmentsHtml ? '<div class="coverage-android-segment-bar" role="progressbar" aria-label="' + window.escapeHTML(window.t('coverageAndroidVersionsAria', {}, lang) || (lang === 'ru' ? 'Версии Android' : 'Android versions')) + '">' + segmentsHtml + '</div>' : '') +
                (chipsHtml ? '<div class="coverage-cockpit-chips">' + chipsHtml + '</div>' : '') +
                countriesLineHtml +
            '</div>'
        );
    }

    // ── Adaptive Brand Filter ──

    function renderCoverageBrandFilter(models, lang) {
        if (!models || models.length === 0) return '';
        var brandMap = {};
        models.forEach(function (m) {
            var b = m.brand || extractDeviceBrand(m.model_name);
            brandMap[b] = (brandMap[b] || 0) + 1;
        });

        var brandNames = Object.keys(brandMap).sort(function (a, b) {
            if (a.toLowerCase() === 'other') return 1;
            if (b.toLowerCase() === 'other') return -1;
            return brandMap[b] - brandMap[a] || a.localeCompare(b);
        });

        var totalChips = brandNames.length + 1;
        var expandedRows = 2;
        if (totalChips <= 6) expandedRows = 2;
        else if (totalChips <= 10) expandedRows = 3;
        else if (totalChips <= 16) expandedRows = 4;
        else expandedRows = 5;

        var currentRows = _isBrandFilterExpanded ? expandedRows : 1;

        var allChips = [];
        var allActive = (_activeBrandFilter === 'all' || !brandMap[_activeBrandFilter]);
        if (allActive) _activeBrandFilter = 'all';

        var allBrandsLabel = window.t('coverageFilterAllBrands', {}, lang) || (lang === 'ru' ? 'Все бренды' : 'All brands');
        allChips.push(
            '<button type="button" class="coverage-brand-chip ' + (allActive ? 'is-active' : '') + '" data-brand="all" onclick="selectCoverageBrand(\'all\')">' +
                '<span class="coverage-brand-chip__text">' + window.escapeHTML(allBrandsLabel) + '</span> ' +
                '<span class="coverage-brand-chip__count">(' + models.length + ')</span>' +
            '</button>'
        );

        brandNames.forEach(function (b) {
            var isActive = (_activeBrandFilter === b);
            allChips.push(
                '<button type="button" class="coverage-brand-chip ' + (isActive ? 'is-active' : '') + '" data-brand="' + window.escapeHTML(b) + '" onclick="selectCoverageBrand(\'' + window.escapeHTML(b) + '\')">' +
                    '<span class="coverage-brand-chip__text">' + window.escapeHTML(b) + '</span> ' +
                    '<span class="coverage-brand-chip__count">(' + brandMap[b] + ')</span>' +
                '</button>'
            );
        });

        var expandBtnHtml = '';
        // "All brands" + one brand = nothing useful to expand; hide the control.
        if (totalChips > 2) {
            var expandTitle = _isBrandFilterExpanded
                ? (window.t('coverageBrandFilterCollapse', {}, lang) || 'Свернуть фильтр брендов')
                : (window.t('coverageBrandFilterExpand', {}, lang) || 'Развернуть фильтр брендов');
            expandBtnHtml = (
                '<button type="button" class="brand-filter-expand-btn' + (_isBrandFilterExpanded ? ' is-expanded' : '') + '" onclick="toggleCoverageBrandFilter()" title="' + window.escapeHTML(expandTitle) + '" aria-label="' + window.escapeHTML(expandTitle) + '" aria-expanded="' + (_isBrandFilterExpanded ? 'true' : 'false') + '">' +
                    coverageExpandToggleIcon() +
                '</button>'
            );
        }

        var brandsTitle = window.t('coverageBrandsLabel', {}, lang) || (lang === 'ru' ? 'Бренды:' : 'Brands:');

        return (
            '<div class="coverage-brands-panel" id="coverage-brands-panel">' +
                '<div class="coverage-brands-panel__head">' +
                    '<span class="coverage-brands-panel__title">' +
                        '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2H2v10l9.29 9.29c.94.94 2.48.94 3.42 0l6.58-6.58c.94-.94.94-2.48 0-3.42L12 2Z"/><path d="M7 7h.01"/></svg>' +
                        '<span>' + window.escapeHTML(brandsTitle) + '</span>' +
                    '</span>' +
                    '<span class="coverage-brands-panel__count">' + brandNames.length + '</span>' +
                '</div>' +
                '<div class="coverage-brand-filter-wrapper' + (_isBrandFilterExpanded ? ' is-expanded' : '') + (expandBtnHtml ? ' has-expand' : '') + '" id="coverage-brand-filter-wrapper">' +
                    '<div class="coverage-brand-filter-track" style="--brand-filter-rows: ' + currentRows + ';">' +
                        allChips.join('') +
                    '</div>' +
                    expandBtnHtml +
                '</div>' +
            '</div>'
        );
    }

    /** Hide expand controls when the strip already fits / has nothing to reveal. */
    function syncCoverageExpandControls() {
        var countryRow = document.querySelector('.coverage-cockpit-countries');
        if (countryRow) {
            var countryList = countryRow.querySelector('.coverage-cockpit-countries__list');
            var countryBtn = countryRow.querySelector('.coverage-country-expand');
            if (countryList && countryBtn) {
                if (_isCountryFilterExpanded) {
                    countryBtn.hidden = false;
                    countryRow.classList.add('has-expand');
                } else {
                    // clientWidth can be 0 while the distribution <details> is closed — treat as unknown, keep for now.
                    var countryNeedsExpand = countryList.clientWidth <= 0
                        ? true
                        : (countryList.scrollWidth > countryList.clientWidth + 2);
                    countryBtn.hidden = !countryNeedsExpand;
                    countryRow.classList.toggle('has-expand', countryNeedsExpand);
                }
            } else {
                countryRow.classList.remove('has-expand');
            }
        }

        var brandWrapper = document.getElementById('coverage-brand-filter-wrapper');
        if (brandWrapper) {
            var brandBtn = brandWrapper.querySelector('.brand-filter-expand-btn');
            var chipCount = brandWrapper.querySelectorAll('.coverage-brand-chip').length;
            if (!brandBtn || chipCount <= 2) {
                if (brandBtn) brandBtn.hidden = true;
                brandWrapper.classList.remove('has-expand');
            } else {
                brandBtn.hidden = false;
                brandWrapper.classList.add('has-expand');
            }
        }
    }

    function selectCoverageBrand(brand) {
        _activeBrandFilter = brand;
        var wrapper = document.getElementById('coverage-brand-filter-wrapper');
        if (wrapper) {
            wrapper.querySelectorAll('.coverage-brand-chip').forEach(function (btn) {
                var bAttr = btn.getAttribute('data-brand') || '';
                btn.classList.toggle('is-active', bAttr === brand);
            });
        }
        var cardList = document.querySelectorAll('.coverage-device-card');
        var visibleCount = 0;
        cardList.forEach(function (card) {
            var cardBrand = card.getAttribute('data-brand') || '';
            var show = (brand === 'all' || cardBrand === brand);
            card.classList.toggle('is-brand-hidden', !show);
            if (show) visibleCount++;
        });
        var emptyNotice = document.getElementById('coverage-brand-empty-notice');
        if (emptyNotice) {
            emptyNotice.style.display = (visibleCount === 0) ? 'block' : 'none';
        }
    }

    function toggleCoverageBrandFilter() {
        _isBrandFilterExpanded = !_isBrandFilterExpanded;
        var wrapper = document.getElementById('coverage-brand-filter-wrapper');
        if (!wrapper) return;
        var track = wrapper.querySelector('.coverage-brand-filter-track');
        var btn = wrapper.querySelector('.brand-filter-expand-btn');
        var totalChips = wrapper.querySelectorAll('.coverage-brand-chip').length;
        var expandedRows = 2;
        if (totalChips <= 6) expandedRows = 2;
        else if (totalChips <= 10) expandedRows = 3;
        else if (totalChips <= 16) expandedRows = 4;
        else expandedRows = 5;

        var rows = _isBrandFilterExpanded ? expandedRows : 1;
        wrapper.classList.toggle('is-expanded', _isBrandFilterExpanded);
        if (track) track.style.setProperty('--brand-filter-rows', rows);
        if (btn) {
            btn.classList.toggle('is-expanded', _isBrandFilterExpanded);
            btn.setAttribute('aria-expanded', _isBrandFilterExpanded ? 'true' : 'false');
            var lang = _getLang();
            var expandTitle = _isBrandFilterExpanded
                ? (window.t('coverageBrandFilterCollapse', {}, lang) || 'Свернуть фильтр брендов')
                : (window.t('coverageBrandFilterExpand', {}, lang) || 'Развернуть фильтр брендов');
            btn.setAttribute('title', expandTitle);
            btn.setAttribute('aria-label', expandTitle);
        }
        syncCoverageExpandControls();
    }

    // ── Aggregated Device Cards (Стопки моделей) ──

    function coverageAndroidMajor(value) {
        var match = String(value == null ? '' : value).match(/\d+/);
        return match ? Number(match[0]) : 0;
    }

    function coverageModelMatchesDimensions(model) {
        if (!_activeCoverageCountries.size && !_activeCoverageAndroid) return true;
        var testers = model.testers || [];
        if (_activeCoverageCountries.size && _activeCoverageAndroid) {
            return testers.some(function (tester) {
                return _activeCoverageCountries.has(String((tester.country || {}).code || '').toUpperCase()) &&
                    coverageAndroidMajor(tester.android_version) === _activeCoverageAndroid;
            });
        }
        if (_activeCoverageCountries.size) {
            return testers.some(function (tester) {
                return _activeCoverageCountries.has(String((tester.country || {}).code || '').toUpperCase());
            });
        }
        return (model.android_major_versions || []).some(function (version) {
            return coverageAndroidMajor(version) === _activeCoverageAndroid;
        }) || (model.android_versions || []).some(function (version) {
            return coverageAndroidMajor(version) === _activeCoverageAndroid;
        }) || testers.some(function (tester) {
            return coverageAndroidMajor(tester.android_version) === _activeCoverageAndroid;
        });
    }

    function renderCoverageDeviceCards(models, lang, keepVisible) {
        if (!models || models.length === 0) {
            return (
                '<div style="text-align: center; padding: 40px 16px; color: var(--text-secondary);">' +
                    '<div style="font-size: 36px; margin-bottom: 10px;">📱</div>' +
                    '<div style="font-size: 15px; font-weight: 700; color: var(--text-color); margin-bottom: 6px;">' +
                        window.escapeHTML(window.t('coverageEmptyTitle', {}, lang) || 'Покрытие ещё формируется') +
                    '</div>' +
                    '<div style="font-size: 12.5px; line-height: 1.4;">' +
                        window.escapeHTML(window.t('coverageEmptyDesc', {}, lang) || 'Данные об устройствах появятся по мере активности тестеров.') +
                    '</div>' +
                '</div>'
            );
        }

        var filteredModels = models;
        if (_activeCoverageModelFilter === 'new' && !keepVisible) {
            filteredModels = models.filter(function (m) { return m.is_new; });
        } else if (_activeCoverageModelFilter === 'defects') {
            filteredModels = models.filter(function (m) {
                return (m.screenshots || []).some(function (s) {
                    return coverageSeriesDefectIndices(_activeCoverageAppId, s).length > 0;
                });
            });
        } else if (_activeCoverageModelFilter === 'text' || _activeCoverageModelFilter === 'video') {
            var reportFlag = _activeCoverageModelFilter === 'video' ? 'has_video' : 'has_text';
            filteredModels = models.filter(function (m) {
                return (m.screenshots || []).some(function (shot) { return shot && shot[reportFlag]; });
            });
        } else if (_activeCoverageModelFilter === 'feedback') {
            filteredModels = models.filter(function (m) {
                return (m.screenshots || []).some(function (shot) {
                    return !!(shot && (shot.has_bug || shot.has_idea || shot.proof_type === 'bug' || shot.proof_type === 'idea'));
                }) || (m.feedback_items || []).some(function (fb) {
                    var type = String(fb && fb.type || '').toLowerCase();
                    return type === 'bug' || type === 'idea';
                });
            });
        }

        if (_activeCoverageCountries.size || _activeCoverageAndroid) {
            filteredModels = filteredModels.filter(coverageModelMatchesDimensions);
            if (!filteredModels.length) {
                return '<div class="coverage-dimension-empty">' +
                    window.escapeHTML(window.t('coverageDimensionEmpty', {}, lang)) +
                    '<button type="button" onclick="clearCoverageDimensions()">' +
                        window.escapeHTML(window.t('coverageDimensionReset', {}, lang)) +
                    '</button></div>';
            }
        }

        if (_activeCoverageModelFilter === 'defects' && filteredModels.length === 0) {
            return (
                '<div class="coverage-defects-empty">' +
                    '<div class="coverage-defects-empty__icon">🛡️</div>' +
                    '<div class="coverage-defects-empty__title">' +
                        window.escapeHTML(window.t('coverageNoDefectsReported', {}, lang) || (lang === 'ru' ? 'Дефекты не отмечены' : 'No defects reported')) +
                    '</div>' +
                    '<div class="coverage-defects-empty__desc">' +
                        window.escapeHTML(window.t('coverageNoDefectsEmpty', {}, lang) || (lang === 'ru'
                            ? 'Дефектов интерфейса пока не отмечено. Вы можете пометить скриншот дефектом в режиме полноэкранного просмотра кнопкой [⚠️ Дефект].'
                            : 'No UI defects reported yet. You can flag a screenshot as a defect in fullscreen view using the [⚠️ Defect] button.')) +
                    '</div>' +
                '</div>'
            );
        }

        if (_activeCoverageModelFilter === 'feedback' && filteredModels.length === 0) {
            return (
                '<div class="coverage-defects-empty">' +
                    '<div class="coverage-defects-empty__icon">💬</div>' +
                    '<div class="coverage-defects-empty__title">' +
                        window.escapeHTML(window.t('coverageNoFeedbackTitle', {}, lang) || (lang === 'ru' ? 'Фидбэков пока нет' : 'No feedback yet')) +
                    '</div>' +
                    '<div class="coverage-defects-empty__desc">' +
                        window.escapeHTML(window.t('coverageNoFeedbackEmpty', {}, lang) || (lang === 'ru' ? 'Здесь появятся баги и рекомендации от тестировщиков.' : 'Bugs and ideas from testers will appear here.')) +
                    '</div>' +
                '</div>'
            );
        }

        if ((_activeCoverageModelFilter === 'text' || _activeCoverageModelFilter === 'video') && filteredModels.length === 0) {
            var reportEmptyTitle = _activeCoverageModelFilter === 'video'
                ? (window.t('coverageNoVideoTitle', {}, lang) || (lang === 'ru' ? 'Видео пока нет' : 'No videos yet'))
                : (window.t('coverageNoTextTitle', {}, lang) || (lang === 'ru' ? 'Текстовых отчётов пока нет' : 'No text reports yet'));
            var reportEmptyDesc = _activeCoverageModelFilter === 'video'
                ? (window.t('coverageNoVideoEmpty', {}, lang) || (lang === 'ru' ? 'Здесь появятся обычные чекины с видео.' : 'Ordinary check-ins with a video will appear here.'))
                : (window.t('coverageNoTextEmpty', {}, lang) || (lang === 'ru' ? 'Здесь появятся обычные чекины с комментарием.' : 'Ordinary check-ins with a comment will appear here.'));
            return (
                '<div class="coverage-defects-empty">' +
                    '<div class="coverage-defects-empty__icon">' + (_activeCoverageModelFilter === 'video' ? '🎬' : '📝') + '</div>' +
                    '<div class="coverage-defects-empty__title">' + window.escapeHTML(reportEmptyTitle) + '</div>' +
                    '<div class="coverage-defects-empty__desc">' + window.escapeHTML(reportEmptyDesc) + '</div>' +
                '</div>'
            );
        }

        if (_activeCoverageModelFilter === 'new' && filteredModels.length === 0) {
            return (
                '<div style="text-align: center; padding: 40px 16px; color: var(--text-secondary);">' +
                    '<div style="font-size: 36px; margin-bottom: 10px;">✨</div>' +
                    '<div style="font-size: 15px; font-weight: 700; color: var(--text-color); margin-bottom: 6px;">' +
                        window.escapeHTML(window.t('coverageNoNewDevices', {}, lang) || (lang === 'ru' ? 'Новых устройств пока нет' : 'No new devices')) +
                    '</div>' +
                '</div>'
            );
        }

        var cardsHtml = filteredModels.map(function (m) {
            var isExpanded = !!_expandedModelKeys[m.model_key];
            var brand = m.brand || extractDeviceBrand(m.model_name);
            var isBrandHidden = (_activeBrandFilter !== 'all' && _activeBrandFilter !== brand);

            // 1. Stack badge
            var tCount = (m.testers || []).length;
            var stackBadgeHtml = '';
            if (tCount > 1) {
                var tWord = lang === 'ru'
                    ? formatPluralRu(tCount, 'тестер', 'тестера', 'тестеров')
                    : (tCount === 1 ? 'tester' : 'testers');
                stackBadgeHtml = '<span class="coverage-device-stack-badge">👥 ' + tCount + ' ' + window.escapeHTML(tWord) + '</span>';
            } else if (tCount === 1) {
                var singleWord = window.t('coverageTesterSingle', {}, lang) || (lang === 'ru' ? '1 тестер' : '1 tester');
                stackBadgeHtml = '<span class="coverage-device-stack-badge coverage-device-stack-badge--single">👤 ' + window.escapeHTML(singleWord) + '</span>';
            }

            // Feedback and status stay in the header; device details live with
            // each tester and screenshot below, where they belong.
            var fbBadges = [];
            if (m.bugs_count > 0) fbBadges.push('<span class="coverage-fb-badge coverage-fb-badge--bug">🐞 ' + m.bugs_count + '</span>');
            if (m.ideas_count > 0) fbBadges.push('<span class="coverage-fb-badge coverage-fb-badge--idea">💡 ' + m.ideas_count + '</span>');
            if (m.reviews_count > 0) fbBadges.push('<span class="coverage-fb-badge coverage-fb-badge--review">★ ' + m.reviews_count + '</span>');

            var currentBadge = m.in_current_iteration
                ? '<span class="coverage-badge-current">' + window.escapeHTML(window.t('coverageCurrentBadge', {}, lang) || 'Текущая') + '</span>'
                : '';
            var newBadge = m.is_new
                ? '<span class="coverage-badge-new">+NEW</span>'
                : '';

            // Inline screenshot gallery
            var galleryHtml = '';
            var screenshots = m.screenshots || [];
            if (isExpanded && screenshots.length > 0) {
                var thumbs = screenshots.map(function (s) {
                    var proofId = Number(s.id);
                    var feedbackId = s.media_source === 'feedback' ? Number(s.feedback_id || 0) : 0;
                    var defectIndices = coverageSeriesDefectIndices(_activeCoverageAppId, s);
                    var imgCount = Number(s.image_count || 1);
                    var firstMedia = Array.isArray(s.media_items) ? s.media_items[0] : null;
                    if (_activeCoverageModelFilter === 'defects' && defectIndices.length && s.media_items) {
                        firstMedia = s.media_items.find(function (item, index) {
                            return (item && item.media_index != null ? Number(item.media_index) : index) === defectIndices[0];
                        }) || firstMedia;
                    }
                    var firstMediaIndex = firstMedia && firstMedia.media_index != null ? Number(firstMedia.media_index) : 0;
                    if (_activeCoverageModelFilter === 'defects' && defectIndices.length) firstMediaIndex = defectIndices[0];
                    var isDefect = defectIndices.length > 0;
                    if (_activeCoverageModelFilter === 'defects' && !isDefect) {
                        return '';
                    }
                    if (_activeCoverageModelFilter === 'text' && !s.has_text) return '';
                    if (_activeCoverageModelFilter === 'video' && !s.has_video) return '';
                    if (_activeCoverageModelFilter === 'feedback' && !(s.has_bug || s.has_idea || s.proof_type === 'bug' || s.proof_type === 'idea')) return '';

                    var tObj = (m.testers || []).find(function (t) { return Number(t.tester_id || 0) === Number(s.tester_id || 0); }) || ((m.testers || []).length === 1 ? m.testers[0] : {});
                    var rawAv = s.android_version || tObj.android_version || '';
                    var matchAv = String(rawAv).match(/(?:android\s*)?(\d+)/i);
                    var osPart = matchAv ? matchAv[1] : String(rawAv).replace(/^Android\s*/i, '').trim();
                    var authorName = s.tester_name || tObj.username || tObj.full_name || '';
                    if (authorName && !/^@/.test(authorName)) {
                        authorName = '@' + authorName;
                    }
                    var dateMatch = String(s.created_at || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
                    var dateLabel = dateMatch ? dateMatch[3] + '.' + dateMatch[2] : '';
                    var width = Number(firstMedia && firstMedia.width || 0);
                    var height = Number(firstMedia && firstMedia.height || 0);
                    var resolutionLabel = width > 0 && height > 0 ? width + '×' + height : '';
                    var screenshotTitle = [dateLabel, rawAv, resolutionLabel, authorName].filter(Boolean).join(' · ');

                    var isBug = !!(s.has_bug || s.proof_type === 'bug');
                    var isIdea = !isBug && !!(s.has_idea || s.proof_type === 'idea');
                    var isReview = !isBug && !isIdea && (s.proof_type === 'play_review' || s.proof_type === 'review');

                    var typeBadgeHtml = '';
                    if (isBug) {
                        var bugWord = window.t('coverageBadgeBug', {}, lang) || (lang === 'ru' ? 'Баг' : 'Bug');
                        typeBadgeHtml = '<span class="coverage-gallery-thumb__type-badge coverage-gallery-thumb__type-badge--bug" title="' + window.escapeHTML(bugWord) + '">🐞 ' + window.escapeHTML(bugWord) + '</span>';
                    } else if (isIdea) {
                        var ideaWord = window.t('coverageBadgeIdea', {}, lang) || (lang === 'ru' ? 'Идея' : 'Idea');
                        typeBadgeHtml = '<span class="coverage-gallery-thumb__type-badge coverage-gallery-thumb__type-badge--idea" title="' + window.escapeHTML(ideaWord) + '">💡 ' + window.escapeHTML(ideaWord) + '</span>';
                    } else if (isReview) {
                        var reviewWord = window.t('coverageBadgeReview', {}, lang) || (lang === 'ru' ? 'Отзыв' : 'Review');
                        typeBadgeHtml = '<span class="coverage-gallery-thumb__type-badge coverage-gallery-thumb__type-badge--review" title="' + window.escapeHTML(reviewWord) + '">★ ' + window.escapeHTML(reviewWord) + '</span>';
                    }

                    var itemClasses = ['coverage-gallery-item'];
                    if (isDefect) itemClasses.push('has-defect');
                    if (isBug) itemClasses.push('has-bug');
                    if (isIdea) itemClasses.push('has-idea');

                    var thumbSource = feedbackId > 0 && firstMedia && firstMedia.file_id ? _getCoverageMediaUrl(firstMedia.file_id) : '';
                    var thumbImgHtml = '<img class="coverage-gallery-thumb__img"' + (proofId > 0 ? ' data-proof-id="' + proofId + '" data-media-index="' + firstMediaIndex + '"' : '') + (thumbSource ? ' src="' + window.escapeHTML(thumbSource) + '"' : '') + ' loading="lazy" decoding="async" alt="" onload="if(this.nextElementSibling)this.nextElementSibling.style.display=\'none\'" onerror="this.style.display=\'none\'; if(this.nextElementSibling) this.nextElementSibling.style.display=\'flex\';">' +
                        '<div class="coverage-gallery-thumb__fallback"><span style="font-size:22px;">📱</span></div>' +
                        (isDefect ? '<span class="coverage-gallery-thumb__defect-icon" title="' + window.escapeHTML(window.t('coverageDefectBadge', {}, lang)) + '">⚠ ' + window.escapeHTML(window.t('coverageDefectBtn', {}, lang)) + ' · ' + defectIndices.length + '</span>' : '');

                    return (
                        '<button type="button" class="' + itemClasses.join(' ') + '" data-proof-id="' + proofId + '" data-feedback-id="' + feedbackId + '" data-media-index="' + firstMediaIndex + '" onclick="openCoverageModelGallery(this.closest(\'.coverage-device-card\').getAttribute(\'data-model-key\'), ' + proofId + ', ' + firstMediaIndex + ', ' + feedbackId + ');" title="' + window.escapeHTML(screenshotTitle) + '" aria-label="' + window.escapeHTML(screenshotTitle || window.t('coverageOpenScreenshotAria', {}, lang) || (lang === 'ru' ? 'Открыть скриншот' : 'Open screenshot')) + '">' +
                            '<div class="coverage-gallery-thumb">' +
                                thumbImgHtml +
                                typeBadgeHtml +
                                (imgCount > 1 ? '<span class="coverage-gallery-thumb__count">+' + (imgCount - 1) + '</span>' : '') +
                                (dateLabel ? '<span class="coverage-gallery-thumb__date">' + window.escapeHTML(dateLabel) + '</span>' : '') +
                                '<span class="coverage-gallery-thumb__meta">' +
                                    (authorName ? '<span class="coverage-gallery-thumb__author notranslate">' + window.escapeHTML(authorName) + '</span>' : '') +
                                    ((osPart || resolutionLabel) ? '<span class="coverage-gallery-thumb__specs">' +
                                        (osPart ? '<span>' + androidIconSvg('coverage-gallery-thumb__android') + window.escapeHTML(osPart) + '</span>' : '') +
                                        ((osPart && resolutionLabel) ? '<span class="coverage-gallery-thumb__sep" aria-hidden="true">·</span>' : '') +
                                        (resolutionLabel ? '<span>' + window.escapeHTML(resolutionLabel) + '</span>' : '') +
                                    '</span>' : '') +
                                '</span>' +
                            '</div>' +
                        '</button>'
                    );
                }).join('');
                galleryHtml = '<div class="coverage-device-gallery"><div class="coverage-device-gallery-scroller">' + thumbs + '</div></div>';
            } else if (isExpanded) {
                galleryHtml = '<div class="coverage-device-gallery"><div class="coverage-device-gallery-empty">' + window.escapeHTML(window.t('coverageScreenshotsEmpty', {}, lang) || 'Скриншоты интерфейса ещё не загружены') + '</div></div>';
            }

            // Accordion Details: Testers HTML
            var testersHtml = isExpanded ? (m.testers || []).map(function (t) {
                var flag = (t.country && t.country.flag) ? t.country.flag : '🌐';
                var cName = (t.country && (lang === 'ru' ? t.country.name_ru : t.country.name)) || '';
                return (
                    '<div class="coverage-tester-row">' +
                        '<div class="coverage-tester-row__left">' +
                            (t.avatar_url
                                ? '<img class="coverage-tester-avatar" src="' + window.escapeHTML(t.avatar_url) + '" alt="" loading="lazy" decoding="async">'
                                : '<div class="coverage-tester-avatar" style="display:flex;align-items:center;justify-content:center;font-size:11px;">👤</div>') +
                            '<span class="coverage-tester-name notranslate">' + window.escapeHTML(t.username || t.full_name || 'Tester #' + t.tester_id) + '</span>' +
                        '</div>' +
                        '<div class="coverage-tester-row__right">' +
                            '<span class="coverage-tester-country">' + flag + ' ' + window.escapeHTML(cName) + '</span>' +
                            (t.android_version ? '<span class="coverage-tester-android">' + window.escapeHTML(t.android_version) + '</span>' : '') +
                        '</div>' +
                    '</div>'
                );
            }).join('') : '';

            // Accordion Details: Feedback HTML
            var feedbackHtml = '';
            if (isExpanded && m.feedback_items && m.feedback_items.length > 0) {
                var fbRows = m.feedback_items.map(function (fb) {
                    var typeClass = fb.type === 'bug' ? 'bug' : (fb.type === 'idea' ? 'idea' : 'review');
                    var typeLabel = fb.type === 'bug'
                        ? (window.t('coverageBadgeBug', {}, lang) || (lang === 'ru' ? 'Баг' : 'Bug'))
                        : (fb.type === 'idea'
                            ? (window.t('coverageBadgeIdea', {}, lang) || (lang === 'ru' ? 'Идея' : 'Idea'))
                            : (window.t('coverageBadgeReview', {}, lang) || (lang === 'ru' ? 'Отзыв' : 'Review')));
                    return (
                        '<button type="button" class="coverage-fb-item-row' + (fb.has_media ? ' has-media' : ' is-text-only') + '" onclick="event.stopPropagation(); openCoverageFeedbackViewer(\'' + window.escapeHTML(m.model_key) + '\', ' + Number(fb.id || 0) + ');">' +
                            '<div class="coverage-fb-item-head">' +
                                '<span class="coverage-fb-item-type coverage-fb-item-type--' + typeClass + '">' + (fb.type === 'bug' ? '🐞 ' : (fb.type === 'idea' ? '💡 ' : '★ ')) + window.escapeHTML(typeLabel) + '</span>' +
                                (fb.has_media ? '<span class="coverage-fb-item-media" title="' + window.escapeHTML(window.t('coverageHasMediaTitle', {}, lang) || (lang === 'ru' ? 'Есть изображение' : 'Image attached')) + '">' + coverageUiIcon('image') + '</span>' : '') +
                                '<span style="font-size:10.5px; opacity:0.6;">' + (fb.status || 'new') + '</span>' +
                            '</div>' +
                            (fb.title ? '<div style="font-weight:600; font-size:12px;">' + window.escapeHTML(fb.title) + '</div>' : '') +
                            '<div class="coverage-fb-item-text">' + window.escapeHTML(fb.text || '') + '</div>' +
                        '</button>'
                    );
                }).join('');
                feedbackHtml = (
                    '<div class="coverage-section-title">💬 ' + window.escapeHTML(window.t('coverageFeedbackFound', {}, lang) || 'Найденный фидбэк') + ' (' + m.feedback_items.length + ')</div>' +
                    '<div class="coverage-fb-items-list">' + fbRows + '</div>'
                );
            } else if (isExpanded) {
                feedbackHtml = (
                    '<div class="coverage-section-title">💬 ' + window.escapeHTML(window.t('coverageFeedbackFound', {}, lang) || 'Найденный фидбэк') + ' (0)</div>' +
                    '<div class="coverage-fb-empty-note">' + window.escapeHTML(window.t('coverageNoIssuesOnDevice', {}, lang) || 'Замечаний на этой модели не зафиксировано') + '</div>'
                );
            }

            // Iterations
            var iterationsHtml = '';
            if (isExpanded && m.iterations && m.iterations.length > 0) {
                var itChips = m.iterations.map(function (it) {
                    return '<span class="coverage-meta-pill">Run #' + it + '</span>';
                }).join(' ');
                iterationsHtml = '<div class="coverage-model-iterations"><span>' + window.escapeHTML(window.t('coverageIterationsLabel', {}, lang) || (lang === 'ru' ? 'Итерации:' : 'Runs:')) + '</span>' + itChips + '</div>';
            }

            var firstScreenshot = _activeCoverageModelFilter === 'defects'
                ? screenshots.find(function (shot) {
                    return coverageSeriesDefectIndices(_activeCoverageAppId, shot).length > 0;
                }) || screenshots[0]
                : (_activeCoverageModelFilter === 'text'
                    ? screenshots.find(function (shot) { return shot && shot.has_text; }) || screenshots[0]
                    : (_activeCoverageModelFilter === 'video'
                        ? screenshots.find(function (shot) { return shot && shot.has_video; }) || screenshots[0]
                        : (_activeCoverageModelFilter === 'feedback'
                            ? screenshots.find(function (shot) { return shot && (shot.has_bug || shot.has_idea || shot.proof_type === 'bug' || shot.proof_type === 'idea'); }) || screenshots[0]
                            : screenshots[0])));
            var coverProofId = firstScreenshot ? Number(firstScreenshot.id || 0) : 0;
            var coverFeedbackId = firstScreenshot && firstScreenshot.media_source === 'feedback' ? Number(firstScreenshot.feedback_id || 0) : 0;
            var coverMedia = firstScreenshot && Array.isArray(firstScreenshot.media_items) ? firstScreenshot.media_items[0] : null;
            var coverMediaIndex = coverMedia && coverMedia.media_index != null ? Number(coverMedia.media_index) : 0;
            var modelDefectCount = screenshots.reduce(function (sum, shot) { return sum + coverageSeriesDefectIndices(_activeCoverageAppId, shot).length; }, 0);
            if (_activeCoverageModelFilter === 'defects' && firstScreenshot) {
                var coverDefects = coverageSeriesDefectIndices(_activeCoverageAppId, firstScreenshot);
                if (coverDefects.length) {
                    coverMediaIndex = coverDefects[0];
                    coverMedia = (firstScreenshot.media_items || []).find(function (item, index) {
                        return (item && item.media_index != null ? Number(item.media_index) : index) === coverMediaIndex;
                    }) || coverMedia;
                }
            }
            var androidLabels = (m.android_versions || []).map(function (v) {
                var found = String(v || '').match(/(?:android\s*)?(\d+)/i);
                return found ? found[1] : String(v || '').replace(/^Android\s*/i, '').trim();
            }).filter(Boolean).sort(function (a, b) { return Number(a) - Number(b); });
            var androidText = androidLabels.length > 1 ? androidLabels[0] + '–' + androidLabels[androidLabels.length - 1] : (androidLabels[0] || '—');
            var compactFeedback = [
                { type: 'bug', count: Number(m.bugs_count || 0), icon: '🐞', label: window.t('coverageBadgeBug', {}, lang) },
                { type: 'idea', count: Number(m.ideas_count || 0), icon: '💡', label: window.t('coverageBadgeIdea', {}, lang) },
                { type: 'review', count: Number(m.reviews_count || 0), icon: '★', label: window.t('coverageBadgeReview', {}, lang) }
            ];
            (m.feedback_items || []).forEach(function (feedback) {
                var type = String(feedback.type || '').toLowerCase();
                if (type.indexOf('review') >= 0) type = 'review';
                var item = compactFeedback.find(function (candidate) { return candidate.type === type; });
                if (item) item.fallbackCount = (item.fallbackCount || 0) + 1;
            });
            compactFeedback.forEach(function (item) { item.count = Math.max(item.count, item.fallbackCount || 0); });
            var compactFindingsHtml = !isExpanded ? compactFeedback.filter(function (item) { return item.count > 0; }).map(function (item) {
                return '<span class="pc-model-card__finding pc-model-card__finding--' + item.type + '" title="' + window.escapeHTML(item.label + ': ' + item.count) + '">' + item.icon + ' ' + item.count + '</span>';
            }).join('') : '';
            var coverSource = coverFeedbackId > 0 && coverMedia && coverMedia.file_id ? _getCoverageMediaUrl(coverMedia.file_id) : '';
            var coverFallback = '<span class="pc-model-card__empty" aria-hidden="true">' + androidIconSvg('pc-model-card__android') + '</span>';
            var coverHtml = !isExpanded && (coverProofId > 0 || coverFeedbackId > 0)
                ? coverFallback + '<img class="pc-model-card__cover coverage-gallery-thumb__img"' + (coverProofId > 0 ? ' data-proof-id="' + coverProofId + '" data-media-index="' + coverMediaIndex + '"' : '') + (coverSource ? ' src="' + window.escapeHTML(coverSource) + '"' : '') + ' loading="lazy" decoding="async" alt="" onerror="this.style.display=\'none\'">'
                : (isExpanded ? '' : coverFallback);
            var screenAction = coverProofId > 0 || coverFeedbackId > 0
                ? 'openCoverageModelGallery(this.closest(\'.coverage-device-card\').getAttribute(\'data-model-key\'), ' + coverProofId + ', ' + coverMediaIndex + ', ' + coverFeedbackId + ');'
                : 'openCoverageModel(this.closest(\'.coverage-device-card\').getAttribute(\'data-model-key\'));';
            var hasCover = coverProofId > 0 || coverFeedbackId > 0;
            var testerLabel = lang === 'ru' ? formatPluralRu(tCount, 'тестер', 'тестера', 'тестеров') : (tCount === 1 ? 'tester' : 'testers');
            var findingsHtml = (m.is_new ? '<span class="pc-model-card__new">+NEW</span>' : '') +
                (modelDefectCount ? '<span class="pc-model-card__finding pc-model-card__finding--defect">⚠ ' + window.escapeHTML(window.t('coverageDefectBtn', {}, lang)) + ' ' + modelDefectCount + '</span>' : '') + compactFindingsHtml;
            return (
                '<div id="cov-model-' + window.escapeHTML(m.model_key) + '" class="coverage-device-card pc-model-card' + (m.is_new ? ' is-new-model' : '') + ' ' + (isExpanded ? 'is-expanded' : '') + (isBrandHidden ? ' is-brand-hidden' : '') + '" data-brand="' + window.escapeHTML(brand) + '" data-model-key="' + window.escapeHTML(m.model_key) + '">' +
                    '<button type="button" class="pc-model-card__footer" title="' + window.escapeHTML(m.model_name) + '" onclick="toggleCoverageModelExpand(this.closest(\'.coverage-device-card\').getAttribute(\'data-model-key\'))" aria-expanded="false">' +
                        '<span class="pc-model-card__footer-copy"><strong class="notranslate">' + window.escapeHTML(m.model_name) + '</strong><small><span>' + coverageUiIcon('user') + tCount + ' ' + window.escapeHTML(testerLabel) + '</span><span>' + androidIconSvg('pc-model-card__meta-android') + 'Android ' + window.escapeHTML(androidText) + '</span></small>' +
                            (findingsHtml ? '<span class="pc-model-card__findings">' + findingsHtml + '</span>' : '') +
                        '</span>' +
                        '<span class="pc-model-card__footer-chevron" aria-hidden="true">' + coverageExpandToggleIcon() + '</span>' +
                    '</button>' +
                    '<button type="button" class="pc-model-card__screen"' + (!hasCover ? ' disabled' : '') + ' onclick="' + screenAction + '" aria-label="' + window.escapeHTML(window.t(hasCover ? 'coverageViewScreenshotsAria' : 'coverageViewDeviceAria', { model: m.model_name }, lang) || ((lang === 'ru' ? 'Открыть: ' : 'Open: ') + m.model_name)) + '">' +
                        '<span class="pc-model-card__preview">' + coverHtml + '</span>' +
                        '<span class="pc-model-card__gallery-copy"><span class="pc-model-card__count">' + coverageUiIcon('stack') + '<strong>' + Number(m.screenshots_count || 0) + '</strong></span>' +
                            '<span class="pc-model-card__gallery-label">' + window.escapeHTML(window.t(hasCover ? 'coverageModelScreenshots' : 'coverageModelNoScreenshots', {}, lang)) + '</span></span>' +
                        (hasCover ? coverageUiIcon('right', 'pc-model-card__gallery-arrow') : '') +
                    '</button>' +
                    (isExpanded ? '<button type="button" class="coverage-device-card__head" onclick="toggleCoverageModelExpand(this.closest(\'.coverage-device-card\').getAttribute(\'data-model-key\'))" aria-expanded="true">' +
                        '<div class="coverage-device-card__head-left">' +
                            '<div class="coverage-device-card__title-row">' +
                                '<span class="coverage-device-name notranslate">' + window.escapeHTML(m.model_name) + '</span>' +
                                stackBadgeHtml +
                                currentBadge +
                                newBadge +
                            '</div>' +
                        '</div>' +
                        '<div class="coverage-device-card__head-right">' +
                            (m.screenshots_count > 0 ? '<span class="coverage-model-evidence" title="' + window.escapeHTML(window.t('coverageEvidenceTitle', {}, lang) || (lang === 'ru' ? 'Скриншоты интерфейса' : 'Interface screenshots')) + '"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="2"/><path d="m20 15-3.2-3.2a1.7 1.7 0 0 0-2.4 0L7 19"/></svg><strong>' + m.screenshots_count + '</strong></span>' : '') +
                            '<div class="coverage-model-feedback-badges">' + fbBadges.join('') + '</div>' +
                            '<span class="coverage-model-card__chevron" aria-hidden="true">' + coverageExpandToggleIcon() + '</span>' +
                        '</div>' +
                    '</button>' +
                    galleryHtml +
                    '<div class="coverage-device-card__details">' +
                        '<div class="coverage-section-title">👥 ' + window.escapeHTML(window.t('coverageTesterTitle', {}, lang) || 'Тестеры') + ' (' + (m.testers || []).length + ')</div>' +
                        '<div class="coverage-testers-list">' + testersHtml + '</div>' +
                        feedbackHtml +
                        iterationsHtml +
                    '</div>' : '') +
                '</div>'
            );
        }).join('');

        var emptyNoticeHtml = '<div id="coverage-brand-empty-notice" style="display:none; text-align:center; padding: 24px 16px; color: var(--text-secondary);">' +
            window.escapeHTML(window.t('coverageNoDevicesForBrand', {}, lang) || (lang === 'ru' ? 'Нет устройств выбранного бренда' : 'No devices for selected brand')) +
        '</div>';

        return '<div class="coverage-models-list" id="coverage-device-cards-list">' + cardsHtml + emptyNoticeHtml + '</div>';
    }

    function renderCoverageArchive(items, lang) {
        if (!items || !items.length) {
            return '<div class="coverage-archive-empty">' + window.escapeHTML(window.t('coverageArchiveEmpty', {}, lang) || (lang === 'ru'
                ? 'Архив пока пуст. Снимки можно отправить сюда из просмотрщика.'
                : 'The archive is empty. Move screenshots here from the viewer.')) + '</div>';
        }
        return '<div class="coverage-archive-grid">' + items.map(function (item) {
            var proofId = Number(item.proof_id || 0);
            var feedbackId = Number(item.feedback_id || 0);
            var mediaIndex = Number(item.media_index || 0);
            var dateMatch = String(item.created_at || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
            var dateLabel = dateMatch ? dateMatch[3] + '.' + dateMatch[2] + '.' + dateMatch[1] : '';
            var modelName = item.model_name || window.t('coverageUnknownModel', {}, lang) || (lang === 'ru' ? 'Неизвестная модель' : 'Unknown model');
            var directSource = feedbackId > 0 && item.file_id ? _getCoverageMediaUrl(item.file_id) : '';
            return '<button type="button" class="coverage-archive-item" onclick="openContinuousCoverageGallery(' + Number(_activeCoverageAppId) + ', { archive: true, initialProofId: ' + proofId + ', initialFeedbackId: ' + feedbackId + ', initialMediaIndex: ' + mediaIndex + ' })" aria-label="' + window.escapeHTML(modelName + (dateLabel ? ' · ' + dateLabel : '')) + '">' +
                '<span class="coverage-archive-item__image">' +
                    '<img class="coverage-gallery-thumb__img"' + (proofId > 0 ? ' data-proof-id="' + proofId + '" data-media-index="' + mediaIndex + '"' : '') + (directSource ? ' src="' + window.escapeHTML(directSource) + '"' : '') + ' loading="lazy" decoding="async" alt="" onerror="this.style.display=\'none\'">' +
                    '<span class="coverage-archive-item__marker" aria-hidden="true">📦</span>' +
                '</span>' +
                '<span class="coverage-archive-item__info"><strong class="notranslate">' + window.escapeHTML(modelName) + '</strong><small>' + window.escapeHTML(dateLabel) + '</small></span>' +
            '</button>';
        }).join('') + '</div>';
    }

    // ── Main Coverage Screen Renderer ──

    function renderCoverageScreen(container, data) {
        var lang = _getLang();
        var stats = data.stats || {};
        var models = data.models || [];

        // Keep the useful dimensions in their disclosure, not in a duplicate header row.
        var cCount = stats.countries_count || (data.countries || []).length;
        var cWord = lang === 'ru'
            ? formatPluralRu(cCount, 'страна', 'страны', 'стран')
            : (cCount === 1 ? 'country' : 'countries');
        var androidMajors = (data.android_versions || []).map(function (item) {
            return Number(item.major_version || (String(item.version || '').match(/\d+/) || [])[0]);
        }).filter(function (version) { return version > 0; }).sort(function (a, b) { return a - b; });
        var androidRange = stats.android_range || (androidMajors.length ? 'Android ' + androidMajors[0] + (androidMajors.length > 1 && androidMajors[0] !== androidMajors[androidMajors.length - 1] ? '–' + androidMajors[androidMajors.length - 1] : '') : '');
        var distributionSummary = '<span class="coverage-distribution__copy"><span class="coverage-distribution__title">' + window.escapeHTML(window.t('coverageAndroidVersionsAndGeography', {}, lang)) + '</span>' +
            '<span class="coverage-distribution__metrics">' + (androidRange ? '<span>' + androidIconSvg('coverage-distribution__android') + window.escapeHTML(androidRange.replace(/^Android\s*/i, '')) + '</span>' : '') +
            '<span>' + coverageUiIcon('globe') + window.escapeHTML(cCount + ' ' + cWord) + '</span></span></span>' + coverageUiIcon('down', 'coverage-distribution__chevron');

        var iconUrl = data.icon_url ? (typeof resolveIconUrl === 'function' ? resolveIconUrl(data.icon_url) : _getCoverageMediaUrl(data.icon_url)) : '';
        var firstLetter = window.escapeHTML(String(data.name || 'P').charAt(0).toUpperCase());
        var iconHtml = (
            '<div style="position:relative; width:34px; height:34px; flex-shrink:0;">' +
                (iconUrl
                    ? '<img class="coverage-header__icon" src="' + window.escapeHTML(iconUrl) + '" alt="" onerror="this.style.display=\'none\'; if(this.nextElementSibling) this.nextElementSibling.style.display=\'flex\';">'
                    : '') +
                '<div class="coverage-header__icon coverage-header__icon--fallback" style="display:' + (iconUrl ? 'none' : 'flex') + ';">' + firstLetter + '</div>' +
            '</div>'
        );

        var currentRun = Number(data.current_iteration || 1);
        var currentRunText = window.t('coverageScopeCurrentRun', { run: currentRun }, lang) || (lang === 'ru' ? ('Текущий запуск (№' + currentRun + ')') : ('Current run (#' + currentRun + ')'));
        var allTimeLabel = window.t('coverageScopeAll', {}, lang) || 'За всё время';

        var aggregatedModels = aggregateModelStacks(models);
        var cockpitHtml = renderCoverageCockpit(data, lang);
        var selectedCountries = (data.countries || []).filter(function (country) {
            return _activeCoverageCountries.has(String(country.code || '').toUpperCase());
        });
        var dimensionNames = [];
        selectedCountries.forEach(function(country) { dimensionNames.push((lang === 'ru' ? country.name_ru : country.name) || country.code); });
        if (_activeCoverageAndroid) dimensionNames.push('Android ' + _activeCoverageAndroid);
        var dimensionFilterHtml = dimensionNames.length && _activeCoverageModelFilter !== 'archive'
            ? '<div class="coverage-dimension-active"><span>' + window.escapeHTML(window.t('coverageDimensionLabel', {}, lang)) + ' ' + window.escapeHTML(dimensionNames.join(' · ')) + '</span>' +
                '<button type="button" onclick="clearCoverageDimensions()" aria-label="' + window.escapeHTML(window.t('coverageDimensionReset', {}, lang)) + '">×</button></div>'
            : '';
        var defectCount = getProjectDefectsCount(_activeCoverageAppId, data);
        var archiveCount = Number(data.archived_count || (data.archived_screenshots || []).length || 0);
        function coverageFlagCount(flag) {
            var ids = {};
            aggregatedModels.forEach(function (model) {
                (model.screenshots || []).forEach(function (shot) {
                    var proofId = Number(shot && shot.id || 0);
                    if (proofId > 0 && shot[flag]) ids[proofId] = true;
                });
            });
            return Object.keys(ids).length;
        }
        var textReportCount = coverageFlagCount('has_text');
        var videoReportCount = coverageFlagCount('has_video');
        function coverageFeedbackCount() {
            var keys = {};
            aggregatedModels.forEach(function (model) {
                (model.screenshots || []).forEach(function (shot) {
                    if (!shot || !(shot.has_bug || shot.has_idea || shot.proof_type === 'bug' || shot.proof_type === 'idea')) return;
                    var fbId = Number(shot.feedback_id || 0);
                    keys[fbId > 0 ? ('fb:' + fbId) : ('proof:' + Number(shot.id || 0))] = true;
                });
                (model.feedback_items || []).forEach(function (fb) {
                    var type = String(fb && fb.type || '').toLowerCase();
                    if ((type === 'bug' || type === 'idea') && Number(fb.id || 0) > 0) keys['fb:' + Number(fb.id)] = true;
                });
            });
            return Object.keys(keys).length;
        }
        var feedbackReportCount = coverageFeedbackCount();
        var hasUnseenModels = aggregatedModels.some(function (m) { return m.is_new; });
        var filterPillsHtml = (
            '<div class="coverage-status-filter-bar">' +
                '<div class="coverage-filter-pills" role="tablist" aria-label="' + window.escapeHTML(window.t('coverageFiltersAria', {}, lang) || (lang === 'ru' ? 'Фильтры' : 'Filters')) + '">' +
                    '<button type="button" class="coverage-filter-pill ' + (_activeCoverageModelFilter === 'all' ? 'is-active' : '') + '" onclick="selectCoverageModelFilter(\'all\')">' +
                        window.escapeHTML(window.t('coverageFilterAll', {}, lang) || (lang === 'ru' ? 'Все' : 'All')) +
                    '</button>' +
                    '<button type="button" class="coverage-filter-pill ' + (_activeCoverageModelFilter === 'new' ? 'is-active' : '') + '" onclick="selectCoverageModelFilter(\'new\')">' +
                        window.escapeHTML(window.t('coverageFilterNew', {}, lang) || (lang === 'ru' ? 'Новые' : 'New')) +
                    '</button>' +
                    '<button type="button" class="coverage-filter-pill coverage-filter-pill--defects ' + (_activeCoverageModelFilter === 'defects' ? 'is-active' : '') + '" onclick="selectCoverageModelFilter(\'defects\')">' +
                        '⚠️ ' + window.escapeHTML(window.t('coverageFilterDefects', {}, lang) || (lang === 'ru' ? 'С дефектами' : 'With defects')) +
                        ' <span class="coverage-filter-pill__count">(' + defectCount + ')</span>' +
                    '</button>' +
                    '<button type="button" class="coverage-filter-pill coverage-filter-pill--feedback ' + (_activeCoverageModelFilter === 'feedback' ? 'is-active' : '') + '" onclick="selectCoverageModelFilter(\'feedback\')">' +
                        '💬 ' + window.escapeHTML(window.t('coverageFilterFeedback', {}, lang) || (lang === 'ru' ? 'Фидбэк' : 'Feedback')) +
                        ' <span class="coverage-filter-pill__count">(' + feedbackReportCount + ')</span>' +
                    '</button>' +
                    '<button type="button" class="coverage-filter-pill coverage-filter-pill--text ' + (_activeCoverageModelFilter === 'text' ? 'is-active' : '') + '" onclick="selectCoverageModelFilter(\'text\')">' +
                        '📝 ' + window.escapeHTML(window.t('coverageFilterText', {}, lang) || (lang === 'ru' ? 'С текстом' : 'With text')) +
                        ' <span class="coverage-filter-pill__count">(' + textReportCount + ')</span>' +
                    '</button>' +
                    '<button type="button" class="coverage-filter-pill coverage-filter-pill--video ' + (_activeCoverageModelFilter === 'video' ? 'is-active' : '') + '" onclick="selectCoverageModelFilter(\'video\')">' +
                        '🎬 ' + window.escapeHTML(window.t('coverageFilterVideo', {}, lang) || (lang === 'ru' ? 'Видео' : 'Video')) +
                        ' <span class="coverage-filter-pill__count">(' + videoReportCount + ')</span>' +
                    '</button>' +
                    '<button type="button" class="coverage-filter-pill coverage-filter-pill--archive ' + (_activeCoverageModelFilter === 'archive' ? 'is-active' : '') + '" onclick="selectCoverageModelFilter(\'archive\')">' +
                        '📦 ' + window.escapeHTML(window.t('coverageFilterArchive', {}, lang) || (lang === 'ru' ? 'Архив' : 'Archive')) + ' <span class="coverage-filter-pill__count">(' + archiveCount + ')</span>' +
                    '</button>' +
                '</div>' +
                (hasUnseenModels && _activeCoverageModelFilter !== 'archive' ? '<button type="button" class="coverage-mark-all-seen" onclick="markAllCoverageViewed()">' + window.escapeHTML(window.t('coverageMarkAllViewed', {}, lang)) + '</button>' : '') +
            '</div>'
        );
        var brandFilterHtml = _activeCoverageModelFilter === 'archive' ? '' : renderCoverageBrandFilter(aggregatedModels, lang);
        var unknownDeviceHtml = '';
        if (_activeCoverageModelFilter === 'all' && !_activeCoverageAndroid && _activeBrandFilter === 'all') {
            var unknownTesters = (data.testers_without_device || []).filter(function(tester) {
                return !_activeCoverageCountries.size || _activeCoverageCountries.has(String(tester.country_code || 'unknown').toUpperCase());
            });
            if (unknownTesters.length) {
                unknownDeviceHtml = '<section class="coverage-unknown-devices">' + unknownTesters.map(function(tester) {
                    var username = String(tester.username || '').replace(/^@+/, '');
                    var name = tester.full_name || (username ? '@' + username : window.t('idLabel', {id:tester.tester_id}, lang));
                    return '<div class="coverage-unknown-device"><span class="notranslate">' + window.escapeHTML(name) +
                        (tester.full_name && username ? '<small>@' + window.escapeHTML(username) + '</small>' : '') +
                        '</span><span class="coverage-unknown-device__hint">' + window.escapeHTML(window.t('coverageDeviceDataMissing', {}, lang)) + '</span></div>';
                }).join('') + '</section>';
            }
        }
        var deviceCardsHtml = _activeCoverageModelFilter === 'archive'
            ? renderCoverageArchive(data.archived_screenshots || [], lang)
            : renderCoverageDeviceCards(aggregatedModels, lang);
        if (unknownDeviceHtml && !aggregatedModels.some(coverageModelMatchesDimensions)) deviceCardsHtml = '';
        deviceCardsHtml += unknownDeviceHtml;

        container.innerHTML = (
            '<div class="coverage-body"><div class="coverage-header">' +
                '<div class="coverage-header__top">' +
                    '<div class="coverage-header__brand">' +
                        '<button type="button" class="coverage-header__back-btn" onclick="closeProjectCoverageModal()" aria-label="' + window.escapeHTML(window.t('coverageBackBtnAria', {}, lang) || (lang === 'ru' ? 'Назад' : 'Back')) + '">←</button>' +
                        iconHtml +
                        '<div class="coverage-header__title-wrap">' +
                            '<div class="coverage-header__title notranslate">' + window.escapeHTML(data.name || 'Project') + '</div>' +
                            '<div class="coverage-header__subtitle">' + window.escapeHTML(window.t('coverageDevicesScreensTitle', {}, lang) || 'Устройства и экраны') + '</div>' +
                        '</div>' +
                    '</div>' +
                '</div>' +
                '<div class="coverage-scope-switcher">' +
                    '<button type="button" class="coverage-scope-btn ' + (_activeCoverageScope === 'current' ? 'is-active' : '') + '" onclick="toggleCoverageScope(\'current\')">' +
                        window.escapeHTML(currentRunText) +
                    '</button>' +
                    '<button type="button" class="coverage-scope-btn ' + (_activeCoverageScope === 'all' ? 'is-active' : '') + '" onclick="toggleCoverageScope(\'all\')">' +
                        window.escapeHTML(allTimeLabel) +
                    '</button>' +
                '</div>' +
            '</div>' +
            '<div class="coverage-workspace">' +
                '<div id="coverage-tab-panel" class="coverage-tab-panel is-unified-view">' +
                    '<div class="coverage-tools">' +
                    filterPillsHtml +
                    brandFilterHtml +
                    (cockpitHtml ? '<details class="coverage-distribution"' + (_activeCoverageTab === 'countries' || dimensionNames.length ? ' open' : '') + '><summary>' + distributionSummary + '</summary>' + cockpitHtml + '</details>' : '') +
                    '</div>' +
                    dimensionFilterHtml +
                    deviceCardsHtml +
                '</div>' +
            '</div></div>'
        );
        var header = container.querySelector('.coverage-header');
        if (header && container.style) {
            container.style.setProperty('--coverage-header-height', header.offsetHeight + 'px');
        }
        bindCoverageScrollHeader(container);
        hydrateCoverageThumbnails(container);
        bindCoverageCountryVisibility(container);
        (window.requestAnimationFrame || function (cb) { setTimeout(cb, 16); })(function () {
            syncCoverageExpandControls();
        });
    }

    function bindCoverageCountryVisibility(container) {
        if (_coverageCountryObserver) _coverageCountryObserver.disconnect();
        _coverageCountryObserver = null;
        if (typeof IntersectionObserver !== 'function') return;
        var scroller = container.querySelector('.coverage-body');
        var details = container.querySelector('.coverage-distribution');
        if (!scroller || !details) return;
        function observeVisibleCountries() {
            if (_coverageCountryObserver) _coverageCountryObserver.disconnect();
            if (!details.open) return;
            var observer = new IntersectionObserver(function (entries) {
                entries.forEach(function (entry) {
                    if (!entry.isIntersecting || entry.intersectionRatio < 0.75) return;
                    if (observer !== _coverageCountryObserver) return;
                    observer.unobserve(entry.target);
                    markCoverageCountryViewed(entry.target.getAttribute('data-country'));
                });
            }, { root: scroller, threshold: 0.75 });
            _coverageCountryObserver = observer;
            details.querySelectorAll('.coverage-country-pill.is-new-country').forEach(function (pill) {
                _coverageCountryObserver.observe(pill);
            });
        }
        details.addEventListener('toggle', function () {
            observeVisibleCountries();
            (window.requestAnimationFrame || function (cb) { setTimeout(cb, 16); })(syncCoverageExpandControls);
        });
        observeVisibleCountries();
    }

    function selectCoverageModelFilter(filter) {
        _activeCoverageModelFilter = filter || 'all';
        if (_activeCoverageModelFilter === 'archive') {
            _activeCoverageCountries.clear();
            _activeCoverageAndroid = 0;
        }
        if (typeof window !== 'undefined') {
            window._activeCoverageModelFilter = _activeCoverageModelFilter;
        }
        var body = document.getElementById('project-coverage-body');
        if (body && _activeCoverageData) {
            renderCoverageScreen(body, _activeCoverageData);
        }
    }

    function refreshCoverageDimensions() {
        var body = document.getElementById('project-coverage-body');
        if (!body || !_activeCoverageData) return;
        var scroller = body.querySelector('.coverage-body');
        var scrollTop = scroller ? scroller.scrollTop : 0;
        var details = body.querySelector('.coverage-distribution');
        var wasOpen = !!(details && details.open);
        var countryStrip = body.querySelector('.coverage-cockpit-countries__list');
        var countryScrollLeft = countryStrip ? countryStrip.scrollLeft : 0;
        renderCoverageScreen(body, _activeCoverageData);
        var nextDetails = body.querySelector('.coverage-distribution');
        if (nextDetails && wasOpen) nextDetails.open = true;
        var nextScroller = body.querySelector('.coverage-body');
        if (nextScroller) nextScroller.scrollTop = scrollTop;
        var nextCountryStrip = body.querySelector('.coverage-cockpit-countries__list');
        if (nextCountryStrip) nextCountryStrip.scrollLeft = countryScrollLeft;
    }

    function selectCoverageCountry(code) {
        var selected = String(code || '').trim().toUpperCase();
        if (!selected) return;
        markCoverageCountryViewed(selected);
        if (_activeCoverageCountries.has(selected)) _activeCoverageCountries.delete(selected);
        else _activeCoverageCountries.add(selected);
        if (_activeCoverageModelFilter === 'archive') _activeCoverageModelFilter = 'all';
        refreshCoverageDimensions();
    }

    function toggleCoverageCountryFilter() {
        _isCountryFilterExpanded = !_isCountryFilterExpanded;
        refreshCoverageDimensions();
    }

    function selectCoverageAndroid(version) {
        var selected = coverageAndroidMajor(version);
        if (!selected) return;
        _activeCoverageAndroid = _activeCoverageAndroid === selected ? 0 : selected;
        if (_activeCoverageModelFilter === 'archive') _activeCoverageModelFilter = 'all';
        refreshCoverageDimensions();
    }

    function clearCoverageDimensions() {
        _activeCoverageCountries.clear();
        _activeCoverageAndroid = 0;
        refreshCoverageDimensions();
    }

    function markAllCoverageViewed() {
        if (!_activeCoverageAppId || !_activeCoverageData) return;
        markProjectCoverageSeen(_activeCoverageAppId, { models: _activeCoverageData.models || [] });
        tagCoverageNewModels(_activeCoverageAppId, _activeCoverageData);
        var body = document.getElementById('project-coverage-body');
        if (body) renderCoverageScreen(body, _activeCoverageData);
    }

    function markCoverageCountryViewed(code) {
        if (!_activeCoverageData || !_activeCoverageAppId) return;
        var countries = (_activeCoverageData.countries || []).filter(function (country) {
            return country && country.code && country.code !== 'unknown' && (!code || String(country.code).toUpperCase() === String(code).toUpperCase());
        });
        markProjectCoverageSeen(_activeCoverageAppId, { countries: countries });
        var body = document.getElementById('project-coverage-body');
        if (!body) return;
        var seen = getProjectResultsSeenState(_activeCoverageAppId).seen_countries;
        var seenMap = {};
        seen.forEach(function (country) { seenMap[String(country).toUpperCase()] = true; });
        body.querySelectorAll('.coverage-country-pill.is-new-country').forEach(function (pill) {
            if (!seenMap[String(pill.getAttribute('data-country') || '').toUpperCase()]) return;
            if (_coverageCountryObserver) _coverageCountryObserver.unobserve(pill);
            pill.classList.remove('is-new-country');
            var badge = pill.querySelector('small');
            if (badge) badge.remove();
        });
        if (!body.querySelector('.coverage-country-pill.is-new-country')) {
            var help = body.querySelector('.coverage-countries-help');
            if (help) help.remove();
        }
    }

    function toggleCoverageScope(scope) {
        _activeCoverageScope = scope;
        openProjectCoverage(_activeCoverageAppId);
    }

    function switchCoverageTab(tab) {
        _activeCoverageTab = tab || 'overview';
        var body = document.getElementById('project-coverage-body');
        if (body && _activeCoverageData) renderCoverageScreen(body, _activeCoverageData);
    }

    function renderCoverageTabContent(data, lang, tab) {
        var aggregated = aggregateModelStacks(data.models || []);
        return renderCoverageDeviceCards(aggregated, lang);
    }

    function bindCoverageScrollHeader(container) {
        var scroller = container && container.querySelector ? container.querySelector('.coverage-body') : null;
        var header = container && container.querySelector ? container.querySelector('.coverage-header') : null;
        if (!scroller || !header) return;
        if (header.parentElement === scroller) return;
        // Move pixel-for-pixel with the content, without a delayed CSS transition.
        // The header overlays the scroller, so its movement does not alter scrollHeight.
        function syncHeaderPosition() {
            var top = Math.max(0, Number(scroller.scrollTop || 0));
            var hidden = Math.min(top, header.offsetHeight);
            header.style.transform = 'translate3d(0, -' + hidden + 'px, 0)';
            header.style.pointerEvents = hidden >= header.offsetHeight ? 'none' : '';
        }
        scroller.addEventListener('scroll', syncHeaderPosition, { passive: true });
        syncHeaderPosition();
    }

    function androidIconSvg(className) {
        var cls = 'coverage-android-icon' + (className ? ' ' + className : '');
        return '<svg class="' + cls + '" viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden="true"><path d="M17.523 15.341a1 1 0 0 1 0-1.999 1 1 0 0 1 0 1.999m-11.046 0a1 1 0 0 1 0-1.999 1 1 0 0 1 0 1.999m11.405-6.02 1.997-3.46a.416.416 0 0 0-.72-.415L17.137 8.95A12.2 12.2 0 0 0 12 7.85c-1.853 0-3.59.394-5.137 1.1L4.841 5.447a.416.416 0 0 0-.72.415l1.997 3.46C2.688 11.186.343 14.658 0 18.76h24c-.344-4.102-2.69-7.574-6.118-9.44"/></svg>';
    }

    function hydrateCoverageThumbnails(container) {
        if (!container || !container.querySelectorAll || typeof window.loadCheckinProofPreviewThumbnail !== 'function') return;
        container.querySelectorAll('.coverage-gallery-thumb__img[data-proof-id]').forEach(function (img) {
            var proofId = Number(img.getAttribute('data-proof-id') || 0);
            var mediaIndex = Number(img.getAttribute('data-media-index') || 0);
            if (proofId <= 0 || img.getAttribute('src')) return;
            window.loadCheckinProofPreviewThumbnail(proofId, mediaIndex).then(function (source) {
                if (!img.isConnected || !source) return;
                img.src = source;
            }).catch(function () {
                if (!img.isConnected) return;
                img.style.display = 'none';
            });
        });
    }

    function expandCoverageModelCard(modelKey, expanded) {
        modelKey = String(modelKey || '');
        _expandedModelKeys[modelKey] = !!expanded;
        var card = document.getElementById('cov-model-' + modelKey);
        var model = _activeCoverageData && aggregateModelStacks(_activeCoverageData.models || []).find(function (m) {
            return String(m.model_key) === modelKey;
        });
        if (expanded && model && model.is_new && !(model.screenshots || []).length) {
            // Devices can be discovered from check-ins before any visual proof exists.
            markProjectCoverageSeen(_activeCoverageAppId, { models: [model] });
            tagCoverageNewModels(_activeCoverageAppId, _activeCoverageData);
            model.is_new = false;
            var markAllButton = document.querySelector('.coverage-status-filter-bar > .coverage-mark-all-seen');
            if (markAllButton && !_activeCoverageData.models.some(function (m) { return m.is_new; })) markAllButton.hidden = true;
        }
        if (card && model) {
            var holder = document.createElement('div');
            holder.innerHTML = renderCoverageDeviceCards([model], _getLang(), true);
            var replacement = holder.querySelector('.coverage-device-card');
            if (replacement) {
                var previousHeight = typeof card.getBoundingClientRect === 'function'
                    ? card.getBoundingClientRect().height : 0;
                card.replaceWith(replacement);
                hydrateCoverageThumbnails(replacement);
                var reduceMotion = typeof window.matchMedia === 'function' &&
                    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                if (!reduceMotion && previousHeight > 0 && typeof replacement.getBoundingClientRect === 'function') {
                    var targetHeight = replacement.getBoundingClientRect().height;
                    if (Math.abs(targetHeight - previousHeight) > 2) {
                        replacement.style.height = previousHeight + 'px';
                        replacement.style.overflow = 'hidden';
                        replacement.style.transition = 'height .28s cubic-bezier(.22,.72,.2,1)';
                        var finish = function () {
                            replacement.style.height = '';
                            replacement.style.overflow = '';
                            replacement.style.transition = '';
                        };
                        replacement.addEventListener('transitionend', function onEnd(event) {
                            if (event.target !== replacement || event.propertyName !== 'height') return;
                            replacement.removeEventListener('transitionend', onEnd);
                            finish();
                        });
                        (window.requestAnimationFrame || function (callback) { setTimeout(callback, 16); })(function () {
                            replacement.style.height = targetHeight + 'px';
                        });
                        setTimeout(finish, 400);
                    }
                }
            }
        } else if (_activeCoverageData) {
            var body = document.getElementById('project-coverage-body');
            if (body) renderCoverageScreen(body, _activeCoverageData);
        }
    }

    function toggleCoverageModelExpand(modelKey) {
        expandCoverageModelCard(modelKey, !_expandedModelKeys[String(modelKey || '')]);
    }

    function openCoverageModelGallery(modelKey, initialProofId, initialMediaIndex, initialFeedbackId) {
        openContinuousCoverageGallery(_activeCoverageAppId, {
            modelKey: String(modelKey || ''),
            initialProofId: Number(initialProofId || 0),
            initialMediaIndex: Number(initialMediaIndex || 0),
            initialFeedbackId: Number(initialFeedbackId || 0),
            onlyDefects: _activeCoverageModelFilter === 'defects',
            onlyText: _activeCoverageModelFilter === 'text',
            onlyVideo: _activeCoverageModelFilter === 'video',
            onlyFeedback: _activeCoverageModelFilter === 'feedback'
        });
    }

    function openCoverageModel(modelKey) {
        expandCoverageModelCard(modelKey, true);
        var card = document.getElementById('cov-model-' + String(modelKey || ''));
        if (card) {
            if (typeof card.scrollIntoView === 'function') {
                card.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        } else {
            var body = document.getElementById('project-coverage-body');
            if (body && _activeCoverageData) {
                renderCoverageScreen(body, _activeCoverageData);
                setTimeout(function () {
                    var c = document.getElementById('cov-model-' + String(modelKey || ''));
                    if (c && typeof c.scrollIntoView === 'function') c.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }, 30);
            }
        }
    }

    // ── Fullscreen Coverage Screenshot Viewer ──

    var _coverageViewerState = {
        isOpen: false,
        isContinuous: false,
        isArchiveViewer: false,
        archiveBusy: false,
        appId: 0,
        proofId: 0,
        items: [],
        images: [],
        currentIndex: 0,
        day: 0,
        modelName: '',
        testerName: '',
        hasBug: false,
        seriesStrip: false,
        openToken: 0
    };

    function _coverageViewerAuthorHtml(item) {
        item = item || {};
        var username = String(item.testerUsername || '').replace(/^@/, '');
        var fullName = String(item.testerFullName || '').trim();
        if (fullName && username && fullName.replace(/^@/, '') === username) fullName = '';
        var html = [];
        if (fullName) html.push('<span class="coverage-screenshot-tester-name notranslate">' + window.escapeHTML(fullName) + '</span>');
        if (/^[A-Za-z0-9_]{5,32}$/.test(username)) {
            html.push('<button type="button" class="coverage-screenshot-tester-link notranslate" onclick="openCoverageTesterChat(event)" aria-label="Open chat with @' + window.escapeHTML(username) + '">@' + window.escapeHTML(username) + '</button>');
        } else if (!html.length) {
            var fallback = String(item.testerName || '').trim();
            if (fallback && !/^Tester\s*#/i.test(fallback) && !/^ID[:\s]/i.test(fallback)) {
                html.push('<span class="notranslate">' + window.escapeHTML(fallback) + '</span>');
            }
        }
        return html.join(' ');
    }

    function openCoverageTesterChat(event) {
        if (event && event.stopPropagation) event.stopPropagation();
        var item = (_coverageViewerState.items || [])[Number(_coverageViewerState.currentIndex || 0)] || {};
        var username = String(item.testerUsername || '').replace(/^@/, '');
        if (!/^[A-Za-z0-9_]{5,32}$/.test(username)) return;
        var url = 'https://t.me/' + username;
        if (window.Telegram && window.Telegram.WebApp && typeof window.Telegram.WebApp.openTelegramLink === 'function') {
            window.Telegram.WebApp.openTelegramLink(url);
        } else if (window.tg && typeof window.tg.openTelegramLink === 'function') {
            window.tg.openTelegramLink(url);
        } else {
            window.open(url, '_blank', 'noopener');
        }
    }

    function _ensureCoverageScreenshotModal() {
        var existing = document.getElementById('coverage-screenshot-modal');
        if (existing) {
            // Upgrade cached index.html too: the script owns the viewer controls.
            if (typeof existing.querySelector === 'function') {
                var actions = existing.querySelector('.coverage-screenshot-actions');
                if (actions) {
                    actions.querySelectorAll('[aria-label="Close"], .coverage-screenshot-close').forEach(function (el) { el.remove(); });
                    if (!document.getElementById('coverage-screenshot-archive-btn')) {
                        actions.insertAdjacentHTML('afterbegin', '<button type="button" id="coverage-screenshot-archive-btn" class="coverage-screenshot-archive-btn" onclick="toggleCurrentCoverageArchive(event)"></button>');
                    }
                    if (!document.getElementById('coverage-screenshot-series-btn')) {
                        actions.insertAdjacentHTML('afterbegin', '<button type="button" id="coverage-screenshot-series-btn" class="coverage-screenshot-series-btn" hidden onclick="openCoverageViewerSeries(event)"></button>');
                    }
                    if (!document.getElementById('coverage-screenshot-topic-btn')) {
                        actions.insertAdjacentHTML('beforeend', '<button type="button" id="coverage-screenshot-topic-btn" class="coverage-screenshot-topic-btn" hidden onclick="openCoverageViewerOriginal(event)"></button>');
                    }
                    if (!document.getElementById('coverage-screenshot-reward-btn')) {
                        actions.insertAdjacentHTML('beforeend', '<button type="button" id="coverage-screenshot-reward-btn" class="coverage-screenshot-reward-btn" hidden onclick="rewardCoverageViewerTester(event)"></button>');
                    }
                }
                var header = existing.querySelector('.coverage-screenshot-header');
                if (header && !header.querySelector('.coverage-screenshot-heading')) {
                    var back = header.querySelector('[aria-label="Back"]');
                    var meta = header.querySelector('.coverage-screenshot-meta');
                    if (back && meta) {
                        var heading = document.createElement('div');
                        heading.className = 'coverage-screenshot-heading';
                        header.prepend(heading);
                        heading.append(back, meta);
                    }
                }
                var stage = existing.querySelector('.coverage-screenshot-stage');
                if (header && !document.getElementById('coverage-screenshot-feedback')) {
                    (stage || header).insertAdjacentHTML('beforeend', '<div id="coverage-screenshot-feedback" class="coverage-viewer-feedback" hidden></div>');
                } else if (stage) {
                    var fbEl = document.getElementById('coverage-screenshot-feedback');
                    if (fbEl && fbEl.parentElement !== stage) stage.appendChild(fbEl);
                }
                if (stage && !document.getElementById('coverage-screenshot-resolution')) {
                    stage.insertAdjacentHTML('beforeend', '<span id="coverage-screenshot-resolution" class="coverage-viewer-resolution" hidden></span>');
                }
                if (stage && !document.getElementById('coverage-screenshot-video-btn')) {
                    stage.insertAdjacentHTML('beforeend', '<button type="button" id="coverage-screenshot-video-btn" class="coverage-viewer-video-btn" hidden onclick="openCoverageViewerOriginal(event)"></button>');
                }
                if (stage && !document.getElementById('coverage-screenshot-load-error')) {
                    stage.insertAdjacentHTML('beforeend', '<button type="button" id="coverage-screenshot-load-error" class="coverage-viewer-load-error" hidden onclick="retryCoverageScreenshot(event)"></button>');
                }
            }
            _initCoverageViewerTouch();
            return;
        }
        var lang = _getLang();
        var modalHtml = (
            '<div id="coverage-screenshot-modal" class="modal-overlay coverage-screenshot-modal" onclick="closeCoverageScreenshotModal(event)">' +
                '<div class="modal-content coverage-screenshot-shell" onclick="event.stopPropagation()">' +
                    '<div class="coverage-screenshot-header">' +
                        '<div class="coverage-screenshot-heading">' +
                            '<button type="button" class="coverage-screenshot-btn" onclick="closeCoverageScreenshotModal()" aria-label="' + window.escapeHTML(window.t('coverageBackBtnAria', {}, lang) || (lang === 'ru' ? 'Назад' : 'Back')) + '">←</button>' +
                            '<div class="coverage-screenshot-meta">' +
                                '<div id="coverage-screenshot-title" class="coverage-screenshot-title"></div>' +
                                '<div id="coverage-screenshot-subtitle" class="coverage-screenshot-subtitle"></div>' +
                            '</div>' +
                        '</div>' +
                        '<div class="coverage-screenshot-actions">' +
                            '<button type="button" id="coverage-screenshot-series-btn" class="coverage-screenshot-series-btn" hidden onclick="openCoverageViewerSeries(event)"></button>' +
                            '<button type="button" id="coverage-screenshot-archive-btn" class="coverage-screenshot-archive-btn" onclick="toggleCurrentCoverageArchive(event)"></button>' +
                            '<button type="button" id="coverage-screenshot-defect-btn" class="coverage-screenshot-defect-btn" onclick="toggleCurrentCoverageDefect(event)" title="' + window.escapeHTML(window.t('coverageDefectTooltip', {}, lang) || (lang === 'ru' ? 'Пометить дефект интерфейса' : 'Flag UI defect')) + '">' +
                                '⚠️ <span>' + window.escapeHTML(window.t('coverageDefectBtn', {}, lang) || (lang === 'ru' ? 'Дефект' : 'Defect')) + '</span>' +
                            '</button>' +
                            '<button type="button" id="coverage-screenshot-topic-btn" class="coverage-screenshot-topic-btn" hidden onclick="openCoverageViewerOriginal(event)"></button>' +
                            '<button type="button" id="coverage-screenshot-reward-btn" class="coverage-screenshot-reward-btn" hidden onclick="rewardCoverageViewerTester(event)"></button>' +
                        '</div>' +
                        '<span id="coverage-screenshot-counter" class="coverage-screenshot-counter" style="display:none;" aria-hidden="true"></span>' +
                    '</div>' +
                    '<div class="coverage-screenshot-stage" id="coverage-screenshot-stage">' +
                        '<button type="button" id="coverage-screenshot-prev" class="coverage-screenshot-nav coverage-screenshot-nav--prev" onclick="stepCoverageScreenshot(-1)" aria-label="' + window.escapeHTML(window.t('coverageNavPrevAria', {}, lang) || (lang === 'ru' ? 'Назад' : 'Previous')) + '" style="display:none;">‹</button>' +
                        '<div class="coverage-screenshot-img-wrap" onclick="toggleCoverageScreenshotZoom()">' +
                            '<img id="coverage-screenshot-img" class="coverage-screenshot-img" src="" alt="" loading="eager" draggable="false">' +
                            '<div id="coverage-screenshot-defect-badge" class="coverage-screenshot-defect-badge" style="display:none;">' + window.escapeHTML(window.t('coverageDefectBadgeFull', {}, lang) || (lang === 'ru' ? '⚠️ ДЕФЕКТ UI' : '⚠️ UI DEFECT')) + '</div>' +
                            '<div id="coverage-screenshot-spinner" class="coverage-screenshot-spinner" style="display:none;"></div>' +
                        '</div>' +
                        '<button type="button" id="coverage-screenshot-next" class="coverage-screenshot-nav coverage-screenshot-nav--next" onclick="stepCoverageScreenshot(1)" aria-label="' + window.escapeHTML(window.t('coverageNavNextAria', {}, lang) || (lang === 'ru' ? 'Вперёд' : 'Next')) + '" style="display:none;">›</button>' +
                        '<span id="coverage-screenshot-resolution" class="coverage-viewer-resolution" hidden></span>' +
                        '<button type="button" id="coverage-screenshot-video-btn" class="coverage-viewer-video-btn" hidden onclick="openCoverageViewerOriginal(event)"></button>' +
                        '<div id="coverage-screenshot-feedback" class="coverage-viewer-feedback" hidden></div>' +
                        '<div id="coverage-screenshot-dots" class="coverage-screenshot-dots" style="display:none;"></div>' +
                    '</div>' +
                '</div>' +
            '</div>'
        );
        document.body.insertAdjacentHTML('beforeend', modalHtml);
        _ensureCoverageScreenshotModal();
    }

    var _coverageSlideCache = new Map();
    function _resolveCoverageSlide(item) {
        var key = String(item.proofId || 0) + ':' + String(item.mediaIndex || 0) + ':' + String(item.fullUrl || item.thumbUrl || '');
        if (_coverageSlideCache.has(key)) return _coverageSlideCache.get(key);
        var request = item.proofId > 0 && typeof window.loadCheckinProofPreviewMedium === 'function'
            ? window.loadCheckinProofPreviewMedium(item.proofId, item.mediaIndex || 0).catch(function () { return item.thumbUrl || item.fullUrl || ''; })
            : Promise.resolve(item.thumbUrl || item.fullUrl || '');
        var resolved = request.then(function (url) {
            if (url && typeof Image === 'function') { var preload = new Image(); preload.src = url; }
            return url;
        });
        _coverageSlideCache.set(key, resolved);
        if (_coverageSlideCache.size > 96) _coverageSlideCache.delete(_coverageSlideCache.keys().next().value);
        return resolved;
    }

    function processCoverageViewerFeedback() {
        var s = _coverageViewerState;
        var item = (s.items || [])[s.currentIndex] || {};
        if (!item.feedbackId) return;
        var appId = s.appId;
        closeCoverageScreenshotModal();
        closeProjectCoverageModal();
        openProjectResultsFeedback(appId, item.proofType, item.feedbackId, true);
    }

    function openCoverageViewerSeries(event) {
        if (event && event.stopPropagation) event.stopPropagation();
        var s = _coverageViewerState;
        var cur = ((s.items || s.images || [])[s.currentIndex]) || {};
        if (Number(cur.photosInStack || 0) < 2) return;
        s.seriesStrip = !s.seriesStrip;
        _renderCoverageViewerRails();
    }

    function jumpCoverageScreenshot(index) {
        var s = _coverageViewerState;
        var list = (s.items && s.items.length) ? s.items : (s.images || []);
        var next = Number(index);
        if (!s.isOpen || next < 0 || next >= list.length) return;
        if (next === s.currentIndex) {
            _renderCoverageViewerRails();
            return;
        }
        s.currentIndex = next;
        _renderCoverageViewerCurrentSlide();
    }

    function openCoverageViewerOriginal(event) {
        if (event && event.stopPropagation) event.stopPropagation();
        var s = _coverageViewerState;
        var cur = ((s.items || s.images || [])[s.currentIndex]) || {};
        var proofId = Number(cur.proofId || s.proofId || 0);
        var mediaIndex = Number(cur.mediaIndex || 0);
        if (proofId > 0 && typeof window.openCheckinProofOriginal === 'function') {
            window.openCheckinProofOriginal(proofId, mediaIndex, event);
        }
    }

    function rewardCoverageViewerTester(event) {
        if (event && event.stopPropagation) event.stopPropagation();
        var s = _coverageViewerState;
        var cur = ((s.items || s.images || [])[s.currentIndex]) || {};
        var appId = Number(cur.appId || s.appId || _activeCoverageAppId || 0);
        var testerId = Number(cur.testerId || 0);
        if (appId <= 0 || testerId <= 0) return;
        if (typeof window.pcRewardTester === 'function') window.pcRewardTester(appId, testerId);
        else if (typeof window.openKarmaSelectPopup === 'function') window.openKarmaSelectPopup(appId, testerId);
    }

    function retryCoverageScreenshot(event) {
        if (event) event.stopPropagation();
        _coverageSlideCache.clear();
        _renderCoverageViewerCurrentSlide();
    }

    function openCoverageFeedbackViewer(modelKey, feedbackId) {
        var model = aggregateModelStacks((_activeCoverageData || {}).models || []).find(function (m) { return String(m.model_key) === String(modelKey); });
        if (!model) return;
        var feedback = (model.feedback_items || []).find(function (fb) { return Number(fb.id) === Number(feedbackId); });
        var shot = (model.screenshots || []).find(function (s) { return Number(s.feedback_id) === Number(feedbackId) || (feedback && Number(feedback.proof_id) > 0 && Number(s.id) === Number(feedback.proof_id)); });
        if (shot) {
            openContinuousCoverageGallery(_activeCoverageAppId, { modelKey: modelKey, initialProofId: Number(shot.id || 0), initialFeedbackId: Number(shot.feedback_id || 0), initialMediaIndex: Number(((shot.media_items || [])[0] || {}).media_index || 0) });
        } else if (feedback) {
            _coverageViewerState.isOpen = true;
            _coverageViewerState.appId = _activeCoverageAppId;
            _coverageViewerState.proofId = 0;
            _coverageViewerState.hasBug = false;
            _coverageViewerState.hasIdea = false;
            _coverageViewerState.isContinuous = false;
            _coverageViewerState.isArchiveViewer = false;
            _coverageViewerState.archiveBusy = false;
            _coverageViewerState.currentIndex = 0;
            _coverageViewerState.items = [{ modelName: model.model_name, proofType: feedback.type, feedbackId: feedback.id, feedbackText: feedback.text, feedbackStatus: feedback.status, textOnly: true }];
            _ensureCoverageScreenshotModal();
            _renderCoverageViewerCurrentSlide();
            document.getElementById('coverage-screenshot-modal').classList.add('active');
            if (typeof syncTelegramBackButton === 'function') syncTelegramBackButton();
        }
    }

    function _initCoverageViewerTouch() {
        var stage = document.getElementById('coverage-screenshot-stage');
        if (!stage || stage._touchBound || typeof stage.addEventListener !== 'function') return;
        stage._touchBound = true;
        var gesture = {
            pointers: {}, scale: 1, panX: 0, panY: 0,
            startScale: 1, startPanX: 0, startPanY: 0,
            startDistance: 0, startMidX: 0, startMidY: 0,
            startX: 0, startY: 0, pointerId: null, beganAt: 0,
            moved: false, pinching: false
        };
        stage._coverageGesture = gesture;

        function getImage() { return document.getElementById('coverage-screenshot-img'); }
        function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
        function pointerPair() { return Object.keys(gesture.pointers).map(function (id) { return gesture.pointers[id]; }); }
        function distance(a, b) {
            var dx = a.x - b.x; var dy = a.y - b.y;
            return Math.sqrt(dx * dx + dy * dy);
        }
        function midpoint(a, b) { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
        function applyTransform(withoutAnimation) {
            var img = getImage();
            if (!img) return;
            var maxX = Math.max(0, ((img.offsetWidth || 0) * gesture.scale - (stage.clientWidth || 0)) / 2 + 10);
            var maxY = Math.max(0, ((img.offsetHeight || 0) * gesture.scale - (stage.clientHeight || 0)) / 2 + 10);
            gesture.panX = clamp(gesture.panX, -maxX, maxX);
            gesture.panY = clamp(gesture.panY, -maxY, maxY);
            img.style.setProperty('--coverage-zoom', String(gesture.scale));
            img.style.setProperty('--coverage-pan-x', gesture.panX + 'px');
            img.style.setProperty('--coverage-pan-y', gesture.panY + 'px');
            img.classList.toggle('is-zoomed', gesture.scale > 1.01);
            img.classList.toggle('is-gesturing', !!withoutAnimation);
        }
        function resetTransform() {
            gesture.scale = 1; gesture.panX = 0; gesture.panY = 0;
            gesture.startScale = 1; gesture.startPanX = 0; gesture.startPanY = 0;
            applyTransform(false);
        }
        stage._resetCoverageTransform = resetTransform;
        stage._toggleCoverageTransform = function () {
            if (gesture.scale > 1.01) resetTransform();
            else { gesture.scale = 1.8; applyTransform(false); }
        };
        function finishSwipe(x, y) {
            var diffX = x - gesture.startX;
            var diffY = y - gesture.startY;
            if (Math.abs(diffX) < 42 || Math.abs(diffX) < Math.abs(diffY) * 1.25) return;
            stage._suppressClick = true;
            setTimeout(function () { stage._suppressClick = false; }, 350);
            stepCoverageScreenshot(diffX < 0 ? 1 : -1);
        }
        var wrap = stage.querySelector('.coverage-screenshot-img-wrap');
        if (wrap) wrap.addEventListener('click', function (event) {
            if (!stage._suppressClick) return;
            event.preventDefault();
            event.stopImmediatePropagation();
            stage._suppressClick = false;
        }, true);
        if (typeof window.PointerEvent === 'function') {
            stage.addEventListener('pointerdown', function (event) {
                if (event.pointerType !== 'touch' && event.pointerType !== 'pen') return;
                var wrapTarget = event.target && typeof event.target.closest === 'function' ? event.target.closest('.coverage-screenshot-img-wrap') : null;
                if (!wrapTarget && event.target === stage) wrapTarget = stage.querySelector('.coverage-screenshot-img-wrap');
                if (!wrapTarget) return;
                gesture.pointers[event.pointerId] = { x: event.clientX, y: event.clientY };
                gesture.pointerId = event.pointerId;
                gesture.startX = event.clientX;
                gesture.startY = event.clientY;
                gesture.beganAt = Date.now();
                gesture.moved = false;
                var downPointers = pointerPair();
                if (downPointers.length === 2) {
                    gesture.pinching = true;
                    gesture.startScale = gesture.scale;
                    gesture.startPanX = gesture.panX;
                    gesture.startPanY = gesture.panY;
                    gesture.startDistance = Math.max(1, distance(downPointers[0], downPointers[1]));
                    var downMid = midpoint(downPointers[0], downPointers[1]);
                    gesture.startMidX = downMid.x;
                    gesture.startMidY = downMid.y;
                    stage._suppressClick = true;
                }
                if (typeof stage.setPointerCapture === 'function') {
                    try { stage.setPointerCapture(event.pointerId); } catch (_) {}
                }
            }, { passive: false });
            stage.addEventListener('pointermove', function (event) {
                if (!gesture.pointers[event.pointerId]) return;
                gesture.pointers[event.pointerId] = { x: event.clientX, y: event.clientY };
                var activePointers = pointerPair();
                if (activePointers.length >= 2) {
                    var currentDistance = distance(activePointers[0], activePointers[1]);
                    var currentMid = midpoint(activePointers[0], activePointers[1]);
                    gesture.scale = clamp(gesture.startScale * (currentDistance / gesture.startDistance), 1, 4);
                    gesture.panX = gesture.startPanX + (currentMid.x - gesture.startMidX);
                    gesture.panY = gesture.startPanY + (currentMid.y - gesture.startMidY);
                    gesture.pinching = true;
                    gesture.moved = true;
                    stage._suppressClick = true;
                    applyTransform(true);
                    event.preventDefault();
                } else if (gesture.scale > 1.01 && gesture.pointerId === event.pointerId) {
                    var dx = event.clientX - gesture.startX;
                    var dy = event.clientY - gesture.startY;
                    if (Math.abs(dx) + Math.abs(dy) > 2) {
                        gesture.panX = gesture.startPanX + dx;
                        gesture.panY = gesture.startPanY + dy;
                        gesture.moved = true;
                        stage._suppressClick = true;
                        applyTransform(true);
                        event.preventDefault();
                    }
                }
            }, { passive: false });
            stage.addEventListener('pointerup', function (event) {
                if (!gesture.pointers[event.pointerId]) return;
                var wasPinching = gesture.pinching;
                delete gesture.pointers[event.pointerId];
                var remaining = pointerPair();
                if (remaining.length === 1) {
                    gesture.pointerId = Number(Object.keys(gesture.pointers)[0]);
                    gesture.startX = remaining[0].x;
                    gesture.startY = remaining[0].y;
                    gesture.startPanX = gesture.panX;
                    gesture.startPanY = gesture.panY;
                    gesture.pinching = false;
                } else {
                    gesture.pointerId = null;
                    gesture.pinching = false;
                    if (gesture.scale < 1.03) resetTransform();
                    else applyTransform(false);
                    if (!wasPinching && !gesture.moved && gesture.scale <= 1.01 && Date.now() - gesture.beganAt < 1200) {
                        finishSwipe(event.clientX, event.clientY);
                    }
                    setTimeout(function () { stage._suppressClick = false; }, 100);
                }
            }, { passive: false });
            stage.addEventListener('pointercancel', function (event) {
                delete gesture.pointers[event.pointerId];
                if (!pointerPair().length) { gesture.pointerId = null; gesture.pinching = false; applyTransform(false); }
            }, { passive: true });
        } else {
            // Fallback for old embedded WebViews without Pointer Events.
            stage.addEventListener('touchstart', function (event) {
                var touches = event.touches;
                if (!touches || !touches.length) return;
                if (touches.length === 1) {
                    gesture.startX = touches[0].clientX;
                    gesture.startY = touches[0].clientY;
                    gesture.beganAt = Date.now();
                    gesture.moved = false;
                } else if (touches.length === 2) {
                    var first = { x: touches[0].clientX, y: touches[0].clientY };
                    var second = { x: touches[1].clientX, y: touches[1].clientY };
                    var startMid = midpoint(first, second);
                    gesture.pinching = true;
                    gesture.startScale = gesture.scale;
                    gesture.startPanX = gesture.panX;
                    gesture.startPanY = gesture.panY;
                    gesture.startDistance = Math.max(1, distance(first, second));
                    gesture.startMidX = startMid.x;
                    gesture.startMidY = startMid.y;
                    stage._suppressClick = true;
                    event.preventDefault();
                }
            }, { passive: false });
            stage.addEventListener('touchmove', function (event) {
                var touches = event.touches;
                if (!touches || !touches.length) return;
                if (touches.length >= 2) {
                    var first = { x: touches[0].clientX, y: touches[0].clientY };
                    var second = { x: touches[1].clientX, y: touches[1].clientY };
                    var currentMid = midpoint(first, second);
                    gesture.scale = clamp(gesture.startScale * (distance(first, second) / gesture.startDistance), 1, 4);
                    gesture.panX = gesture.startPanX + currentMid.x - gesture.startMidX;
                    gesture.panY = gesture.startPanY + currentMid.y - gesture.startMidY;
                    gesture.pinching = true;
                    gesture.moved = true;
                    stage._suppressClick = true;
                    applyTransform(true);
                    event.preventDefault();
                } else if (gesture.scale > 1.01) {
                    var dx = touches[0].clientX - gesture.startX;
                    var dy = touches[0].clientY - gesture.startY;
                    if (Math.abs(dx) + Math.abs(dy) > 2) {
                        gesture.panX = gesture.startPanX + dx;
                        gesture.panY = gesture.startPanY + dy;
                        gesture.moved = true;
                        stage._suppressClick = true;
                        applyTransform(true);
                        event.preventDefault();
                    }
                }
            }, { passive: false });
            stage.addEventListener('touchend', function (event) {
                var wasPinching = gesture.pinching;
                if (event.touches && event.touches.length === 1) {
                    gesture.startX = event.touches[0].clientX;
                    gesture.startY = event.touches[0].clientY;
                    gesture.startPanX = gesture.panX;
                    gesture.startPanY = gesture.panY;
                    gesture.pinching = false;
                    return;
                }
                gesture.pinching = false;
                if (gesture.scale < 1.03) resetTransform();
                else applyTransform(false);
                if (!wasPinching && !gesture.moved && event.changedTouches && event.changedTouches.length === 1 && Date.now() - gesture.beganAt < 1200) {
                    finishSwipe(event.changedTouches[0].clientX, event.changedTouches[0].clientY);
                }
                setTimeout(function () { stage._suppressClick = false; }, 100);
            }, { passive: false });
        }
    }

    function _renderCoverageViewerCurrentSlide() {
        var s = _coverageViewerState;
        var list = (s.items && s.items.length > 0) ? s.items : (s.images || []);
        if (!list || list.length === 0) return;
        var cur = list[s.currentIndex] || {};
        var lang = _getLang();
        var feedbackPanel = document.getElementById('coverage-screenshot-feedback');
        var slideComment = String(cur.feedbackText || cur.note || '').trim();
        if (feedbackPanel) {
            var pending = !['accepted', 'rejected', 'processed', 'resolved'].includes(String(cur.feedbackStatus || ''));
            feedbackPanel.hidden = !slideComment && !cur.isNew && !(cur.feedbackId && pending);
            if (cur.isNew) feedbackPanel.classList.add('is-new-model');
            else feedbackPanel.classList.remove('is-new-model');
            var isNewOnly = !!cur.isNew && !slideComment && !(cur.feedbackId && pending);
            if (isNewOnly) feedbackPanel.classList.add('is-new-only');
            else feedbackPanel.classList.remove('is-new-only');
            feedbackPanel.innerHTML = (cur.isNew ? '<span class="coverage-viewer-new"><span>' + window.escapeHTML(window.t('coverageNewModelBadge', {}, lang) || (lang === 'ru' ? 'Новая модель' : 'New model')) + '</span></span>' : '') +
                (slideComment ? '<div class="coverage-viewer-feedback__text">💬 ' + window.escapeHTML(slideComment) + '</div>' : '') +
                (cur.feedbackId && pending ? '<button type="button" class="coverage-viewer-process" onclick="processCoverageViewerFeedback()">' + window.escapeHTML(window.t('coverageProcessFeedbackBtn', {}, lang) || (lang === 'ru' ? 'Обработать фидбэк →' : 'Review feedback →')) + '</button>' : '');
        }

        var titleEl = document.getElementById('coverage-screenshot-title');
        var subtitleEl = document.getElementById('coverage-screenshot-subtitle');
        var counterEl = document.getElementById('coverage-screenshot-counter');
        var imgEl = document.getElementById('coverage-screenshot-img');
        var spinnerEl = document.getElementById('coverage-screenshot-spinner');
        var prevBtn = document.getElementById('coverage-screenshot-prev');
        var nextBtn = document.getElementById('coverage-screenshot-next');
        var dotsEl = document.getElementById('coverage-screenshot-dots');
        var defectBtn = document.getElementById('coverage-screenshot-defect-btn');
        var archiveBtn = document.getElementById('coverage-screenshot-archive-btn');
        var defectBadge = document.getElementById('coverage-screenshot-defect-badge');
        var imgWrap = imgEl ? (typeof imgEl.closest === 'function' ? imgEl.closest('.coverage-screenshot-img-wrap') : (imgEl.parentElement || null)) : null;
        var loadError = document.getElementById('coverage-screenshot-load-error');
        if (loadError) {
            loadError.hidden = true;
            loadError.textContent = window.t('coverageImageLoadError', {}, lang) || (lang === 'ru' ? 'Не удалось загрузить изображение · Повторить' : 'Unable to load image · Retry');
        }

        // Title: {Manufacturer} {Model} · Android {OS} (e.g. Samsung Galaxy S23 · A14)
        if (titleEl) {
            titleEl.textContent = cur.deviceTitle || cur.modelName || s.modelName || (cur.day ? 'D' + cur.day : (window.t('coverageScreenshotDefaultTitle', {}, lang) || (lang === 'ru' ? 'Скриншот' : 'Screenshot')));
        }

        if (subtitleEl) {
            var subParts = [];
            if (Number(cur.totalReports || 0) > 1) {
                subParts.push((lang === 'ru' ? 'Отчёт ' : 'Report ') + (cur.reportIndex || 1) + '/' + cur.totalReports);
                if (Number(cur.photosInStack || 1) > 1) {
                    subParts.push((lang === 'ru' ? 'фото ' : 'photo ') + (cur.photoInStack || 1) + '/' + cur.photosInStack);
                }
            } else if (cur.totalDevices && cur.totalDevices > 1) {
                var progressText = window.t('coverageGalleryProgress', {
                    deviceIndex: cur.deviceIndex || 1,
                    totalDevices: cur.totalDevices || 1,
                    photoIndex: cur.photoIndex || (s.currentIndex + 1),
                    totalPhotos: cur.totalPhotos || list.length,
                    deviceCurrent: cur.deviceIndex || 1,
                    deviceTotal: cur.totalDevices || 1,
                    photoCurrent: cur.photoIndex || (s.currentIndex + 1),
                    photoTotal: cur.totalPhotos || list.length
                }, lang);
                if (!progressText || progressText === 'coverageGalleryProgress') {
                    progressText = (lang === 'ru'
                        ? ('Устройство ' + (cur.deviceIndex || 1) + ' из ' + (cur.totalDevices || 1) + ' · фото ' + (cur.photoIndex || (s.currentIndex + 1)) + '/' + (cur.totalPhotos || list.length))
                        : ('Device ' + (cur.deviceIndex || 1) + ' of ' + (cur.totalDevices || 1) + ' · photo ' + (cur.photoIndex || (s.currentIndex + 1)) + '/' + (cur.totalPhotos || list.length)));
                }
                subParts.push(progressText);
            } else {
                var totalOnDev = cur.totalPhotos || list.length;
                if (cur.totalStacks > 1) {
                    var seriesText = window.t('coverageGallerySeries', {
                        stackIndex: cur.stackIndex,
                        totalStacks: cur.totalStacks,
                        photoInStack: cur.photoInStack,
                        photosInStack: cur.photosInStack
                    }, lang);
                    if (!seriesText || seriesText === 'coverageGallerySeries') {
                        seriesText = (lang === 'ru' ? 'Серия ' : 'Series ') + cur.stackIndex + '/' + cur.totalStacks + ' · ' + (lang === 'ru' ? 'фото ' : 'photo ') + cur.photoInStack + '/' + cur.photosInStack;
                    }
                    subParts.push(seriesText);
                } else if (totalOnDev > 1) {
                    var photoText = window.t('coverageGallerySinglePhoto', {
                        photoIndex: cur.photoIndex || (s.currentIndex + 1),
                        totalPhotos: totalOnDev
                    }, lang);
                    if (!photoText || photoText === 'coverageGallerySinglePhoto') {
                        photoText = (lang === 'ru' ? 'Фото ' : 'Photo ') + (cur.photoIndex || (s.currentIndex + 1)) + '/' + totalOnDev;
                    }
                    subParts.push(photoText);
                } else if (cur.day || s.day) {
                    subParts.push('D' + (cur.day || s.day));
                }
            }
            var authorHtml = _coverageViewerAuthorHtml(cur);
            if (authorHtml) subParts.push(authorHtml);
            if (cur.hasBug || s.hasBug || cur.proofType === 'bug') {
                subParts.push('<span style="color:#f87171;font-weight:700;">🐞 ' + window.escapeHTML(window.t('coverageBadgeBug', {}, lang) || (lang === 'ru' ? 'Баг' : 'Bug')) + '</span>');
            } else if (cur.hasIdea || s.hasIdea || cur.proofType === 'idea') {
                subParts.push('<span style="color:#fbbf24;font-weight:700;">💡 ' + window.escapeHTML(window.t('coverageBadgeIdea', {}, lang) || (lang === 'ru' ? 'Идея' : 'Idea')) + '</span>');
            } else if (cur.proofType === 'play_review' || cur.proofType === 'review') {
                subParts.push('<span style="color:#c084fc;font-weight:700;">★ ' + window.escapeHTML(window.t('coverageBadgeReview', {}, lang) || (lang === 'ru' ? 'Отзыв' : 'Review')) + '</span>');
            }
            subtitleEl.innerHTML = subParts.join(' · ');
        }

        // Counter
        if (counterEl) {
            counterEl.style.display = 'none';
            counterEl.textContent = (s.currentIndex + 1) + ' / ' + list.length;
        }

        // Defect status
        var curAppId = cur.appId || s.appId || _activeCoverageAppId;
        var proofId = cur.proofId != null ? Number(cur.proofId) : Number(s.proofId || 0);
        if (proofId > 0) {
            var seenAppId = curAppId;
            var seenProofId = proofId;
            (window.requestAnimationFrame || function (cb) { setTimeout(cb, 16); })(function () {
                if (!_coverageViewerState.isOpen) return;
                markResultsReportSeen(seenAppId, seenProofId);
            });
        }
        var feedbackId = Number(cur.feedbackId || 0);
        var mediaIndex = cur.mediaIndex != null ? cur.mediaIndex : 0;
        var hasDefect = isScreenshotDefect(curAppId, proofId > 0 ? proofId : 'feedback-' + feedbackId, mediaIndex);
        var seriesBtn = document.getElementById('coverage-screenshot-series-btn');
        var topicBtn = document.getElementById('coverage-screenshot-topic-btn');
        var rewardBtn = document.getElementById('coverage-screenshot-reward-btn');
        var resolutionEl = document.getElementById('coverage-screenshot-resolution');
        var videoBtn = document.getElementById('coverage-screenshot-video-btn');
        if (seriesBtn) {
            var stackCount = Number(cur.photosInStack || 0);
            seriesBtn.hidden = !(proofId > 0 && stackCount > 1);
            seriesBtn.textContent = '▦ ' + stackCount;
            seriesBtn.title = window.t('pcProofOverviewTitle', {}, lang) || (lang === 'ru' ? 'Все скриншоты' : 'All screenshots');
            seriesBtn.classList.toggle('is-active', !!s.seriesStrip && stackCount > 1);
            seriesBtn.setAttribute('aria-expanded', s.seriesStrip && stackCount > 1 ? 'true' : 'false');
        }
        if (topicBtn) {
            topicBtn.hidden = !(proofId > 0 && typeof window.openCheckinProofOriginal === 'function');
            topicBtn.textContent = '↗ ' + (lang === 'ru' ? 'Топик' : 'Topic');
            topicBtn.title = window.t('pcProofOpenTopic', {}, lang) || (lang === 'ru' ? 'Открыть в топике' : 'Open in topic');
        }
        if (rewardBtn) {
            var curTesterId = Number(cur.testerId || 0);
            rewardBtn.hidden = !(curAppId > 0 && curTesterId > 0 && (typeof window.pcRewardTester === 'function' || typeof window.openKarmaSelectPopup === 'function'));
            rewardBtn.textContent = '☯';
            rewardBtn.title = window.t('karmaSelectTitle', {}, lang) || (lang === 'ru' ? 'Благодарность тестировщику' : 'Tester appreciation');
        }
        if (resolutionEl) {
            var width = Number(cur.width || 0);
            var height = Number(cur.height || 0);
            resolutionEl.hidden = !(width > 0 && height > 0);
            resolutionEl.textContent = width > 0 && height > 0 ? (width + '×' + height) : '';
        }
        if (videoBtn) {
            var isVideo = String(cur.mimeType || '').indexOf('video/') === 0 || !!cur.hasVideo;
            videoBtn.hidden = !(isVideo && proofId > 0 && typeof window.openCheckinProofOriginal === 'function');
            videoBtn.textContent = lang === 'ru' ? '▶ Видео · Смотреть в Telegram' : '▶ Video · Watch in Telegram';
        }

        if (archiveBtn) {
            archiveBtn.style.display = !cur.textOnly && curAppId > 0 && (proofId > 0 || feedbackId > 0) ? 'inline-flex' : 'none';
            archiveBtn.disabled = !!s.archiveBusy;
            archiveBtn.textContent = cur.isArchived
                ? (window.t('coverageArchiveRestoreBtn', {}, lang) || (lang === 'ru' ? '↩️ Вернуть' : '↩️ Restore'))
                : (window.t('coverageArchiveMoveBtn', {}, lang) || (lang === 'ru' ? '📦 В архив' : '📦 Archive'));
            if (typeof archiveBtn.setAttribute === 'function') {
                archiveBtn.setAttribute('aria-label', cur.isArchived
                    ? (window.t('coverageArchiveRestoreAria', {}, lang) || (lang === 'ru' ? 'Вернуть скриншот из архива' : 'Restore screenshot from archive'))
                    : (window.t('coverageArchiveMoveAria', {}, lang) || (lang === 'ru' ? 'Переместить скриншот в архив' : 'Move screenshot to archive')));
            }
        }

        if (defectBtn) {
            defectBtn.style.display = cur.textOnly ? 'none' : 'inline-flex';
            if (defectBtn.classList && typeof defectBtn.classList.toggle === 'function') {
                defectBtn.classList.toggle('is-defect-active', hasDefect);
            } else if (defectBtn.classList) {
                if (hasDefect) defectBtn.classList.add('is-defect-active');
                else defectBtn.classList.remove('is-defect-active');
            }
            if (typeof defectBtn.setAttribute === 'function') {
                defectBtn.setAttribute('aria-pressed', hasDefect ? 'true' : 'false');
                defectBtn.setAttribute('title', window.t('coverageDefectTooltip', {}, lang) || (lang === 'ru' ? 'Пометить дефект интерфейса' : 'Flag UI defect'));
            }
            var defectLabel = window.t('coverageDefectBtn', {}, lang) || (lang === 'ru' ? 'Дефект' : 'Defect');
            defectBtn.innerHTML = '⚠️ <span>' + window.escapeHTML(defectLabel) + '</span>';
        }
        if (defectBadge) {
            defectBadge.style.display = hasDefect ? 'inline-flex' : 'none';
            var badgeText = window.t('coverageDefectBadgeFull', {}, lang) || (lang === 'ru' ? '⚠️ ДЕФЕКТ UI' : '⚠️ UI DEFECT');
            defectBadge.textContent = badgeText;
        }
        if (imgWrap && imgWrap.classList) {
            if (typeof imgWrap.classList.toggle === 'function') {
                imgWrap.classList.toggle('has-defect', hasDefect);
            } else {
                if (hasDefect) imgWrap.classList.add('has-defect');
                else imgWrap.classList.remove('has-defect');
            }
        }

        // Navigation buttons
        if (prevBtn) {
            prevBtn.style.display = list.length > 1 ? 'flex' : 'none';
            prevBtn.style.opacity = s.currentIndex > 0 ? '1' : '0.25';
            prevBtn.style.pointerEvents = s.currentIndex > 0 ? 'auto' : 'none';
            if (typeof prevBtn.setAttribute === 'function') {
                prevBtn.setAttribute('aria-label', window.t('coverageNavPrevAria', {}, lang) || (lang === 'ru' ? 'Назад' : 'Previous'));
            }
        }
        if (nextBtn) {
            nextBtn.style.display = list.length > 1 ? 'flex' : 'none';
            nextBtn.style.opacity = s.currentIndex < list.length - 1 ? '1' : '0.25';
            nextBtn.style.pointerEvents = s.currentIndex < list.length - 1 ? 'auto' : 'none';
            if (typeof nextBtn.setAttribute === 'function') {
                nextBtn.setAttribute('aria-label', window.t('coverageNavNextAria', {}, lang) || (lang === 'ru' ? 'Вперёд' : 'Next'));
            }
        }

        // Dots (render only if <= 10 items). A report rail replaces them.
        if (dotsEl) {
            if (Number(cur.totalReports || 0) > 1) {
                dotsEl.style.display = 'none';
            } else if (list.length > 1 && list.length <= 10) {
                dotsEl.style.display = 'flex';
                var dotsHtml = '';
                for (var d = 0; d < list.length; d++) {
                    dotsHtml += '<div class="coverage-screenshot-dot ' + (d === s.currentIndex ? 'is-active' : '') + '"></div>';
                }
                dotsEl.innerHTML = dotsHtml;
            } else {
                dotsEl.style.display = 'none';
            }
        }

        // Image loading
        if (imgEl) {
            imgEl.style.display = cur.textOnly ? 'none' : '';
            resetCoverageScreenshotZoom();
            imgEl.classList.remove('is-zoomed', 'is-gesturing');
            var targetSrc = cur.thumbUrl || cur.fullUrl || '';
            if (spinnerEl) spinnerEl.style.display = cur.textOnly ? 'none' : 'block';
            imgEl.style.opacity = '0.35';
            clearTimeout(s.loadTimeout);
            s.loadTimeout = setTimeout(function () {
                if (spinnerEl) spinnerEl.style.display = 'none';
                if (loadError && !cur.textOnly && !imgEl.naturalWidth) loadError.hidden = false;
            }, 12000);

            imgEl.onload = function () {
                clearTimeout(s.loadTimeout);
                if (spinnerEl) spinnerEl.style.display = 'none';
                if (loadError) loadError.hidden = true;
                imgEl.style.opacity = '1';
                if (!cur.reviewed && cur.modelKey) {
                    cur.reviewed = true;
                    markProjectCoverageSeen(s.appId, { models: [{ model_key: cur.modelKey, android_versions: [cur.androidVersion || null] }] });
                }
            };
            imgEl.onerror = function () {
                if (cur.thumbUrl && imgEl.getAttribute('src') !== cur.thumbUrl) {
                    imgEl.src = cur.thumbUrl;
                } else {
                    clearTimeout(s.loadTimeout);
                    if (spinnerEl) spinnerEl.style.display = 'none';
                    if (loadError) loadError.hidden = false;
                    imgEl.style.opacity = '1';
                }
            };
            if (targetSrc) imgEl.src = targetSrc;
            else imgEl.removeAttribute('src');

            // Show the signed thumbnail immediately, then swap in the medium image.
            // Both requests are bound to the active slide so rapid swipes cannot paint stale media.
            var slideIdx = s.currentIndex;
            var slideItem = cur;
            var isCurrentSlide = function () {
                return _coverageViewerState.currentIndex === slideIdx &&
                    ((_coverageViewerState.items || _coverageViewerState.images || [])[slideIdx] || null) === slideItem;
            };
            if (proofId > 0 && !targetSrc && typeof window.loadCheckinProofPreviewThumbnail === 'function') {
                window.loadCheckinProofPreviewThumbnail(proofId, mediaIndex).then(function (src) {
                    if (isCurrentSlide() && src && !imgEl.getAttribute('src')) imgEl.src = src;
                }).catch(function () {});
            }
            if (!cur.textOnly) {
                _resolveCoverageSlide(cur).then(function (src) {
                    if (isCurrentSlide() && src) {
                        if (imgEl.getAttribute('src') !== src) imgEl.src = src;
                    }
                }).catch(function () {});
                // Bound look-ahead: parallel warm-up, never load the whole gallery.
                [s.currentIndex + 1, s.currentIndex + 2, s.currentIndex - 1].forEach(function (index) {
                    if (list[index]) _resolveCoverageSlide(list[index]).catch(function () {});
                });
            }
        }
        _renderCoverageViewerRails();
    }

    function _paintCoverageRailThumb(img) {
        var proofId = Number(img.getAttribute('data-proof-id') || 0);
        var mediaIndex = Number(img.getAttribute('data-media-index') || 0);
        if (proofId <= 0 || typeof window.loadCheckinProofPreviewThumbnail !== 'function') return;
        window.loadCheckinProofPreviewThumbnail(proofId, mediaIndex).then(function (src) {
            if (src && img.isConnected) img.src = src;
        }).catch(function () {});
    }

    function _renderCoverageViewerRails() {
        var stage = document.getElementById('coverage-screenshot-stage');
        if (stage && !document.getElementById('coverage-screenshot-report-rail')) {
            stage.insertAdjacentHTML('beforeend', '<div id="coverage-screenshot-report-rail" class="coverage-viewer-report-rail" hidden></div>');
        }
        if (stage && !document.getElementById('coverage-screenshot-series-strip')) {
            stage.insertAdjacentHTML('beforeend', '<div id="coverage-screenshot-series-strip" class="coverage-viewer-series" hidden></div>');
        }
        var reportHost = document.getElementById('coverage-screenshot-report-rail');
        var seriesHost = document.getElementById('coverage-screenshot-series-strip');
        var s = _coverageViewerState;
        var list = (s.items && s.items.length) ? s.items : (s.images || []);
        var cur = list[s.currentIndex] || {};
        var reports = [];
        var seenReports = {};
        list.forEach(function (item, index) {
            if (!item || Number(item.totalReports || 0) < 2) return;
            var key = String(item.reportKey || item.proofId || index);
            if (seenReports[key]) return;
            seenReports[key] = true;
            reports.push({ index: index, item: item, key: key });
        });
        if (reportHost) {
            if (reports.length < 2) {
                reportHost.hidden = true;
                reportHost.innerHTML = '';
            } else {
                var currentKey = String(cur.reportKey || cur.proofId || '');
                reportHost.hidden = false;
                reportHost.innerHTML = reports.map(function (rep) {
                    var count = Number(rep.item.photosInStack || 1);
                    return '<button type="button" class="coverage-viewer-report' + (rep.key === currentKey ? ' is-active' : '') + '" onclick="jumpCoverageScreenshot(' + rep.index + ')">' +
                        '<img alt="" data-proof-id="' + Number(rep.item.proofId || 0) + '" data-media-index="' + Number(rep.item.mediaIndex || 0) + '">' +
                        (count > 1 ? '<span class="coverage-viewer-report__count">' + count + '</span>' : '') +
                        '<span class="coverage-viewer-report__n">' + window.escapeHTML(String(rep.item.reportIndex || '')) + '</span>' +
                    '</button>';
                }).join('');
                reportHost.querySelectorAll('img').forEach(_paintCoverageRailThumb);
                var activeReport = reportHost.querySelector('.is-active');
                if (activeReport && typeof activeReport.scrollIntoView === 'function') {
                    activeReport.scrollIntoView({ inline: 'center', block: 'nearest' });
                }
            }
        }
        var proofId = Number(cur.proofId || 0);
        var frames = [];
        if (s.seriesStrip && proofId > 0 && Number(cur.photosInStack || 0) > 1) {
            list.forEach(function (item, index) {
                if (Number(item && item.proofId || 0) === proofId) frames.push({ index: index, item: item });
            });
        }
        if (seriesHost) {
            if (frames.length < 2) {
                seriesHost.hidden = true;
                seriesHost.innerHTML = '';
            } else {
                seriesHost.hidden = false;
                seriesHost.innerHTML = frames.map(function (frame) {
                    return '<button type="button" class="coverage-viewer-series__item' + (frame.index === s.currentIndex ? ' is-active' : '') + '" onclick="jumpCoverageScreenshot(' + frame.index + ')">' +
                        '<img alt="" data-proof-id="' + proofId + '" data-media-index="' + Number(frame.item.mediaIndex || 0) + '">' +
                        '<span>' + window.escapeHTML(String(frame.item.photoInStack || '')) + '</span>' +
                    '</button>';
                }).join('');
                seriesHost.querySelectorAll('img').forEach(_paintCoverageRailThumb);
                var activeFrame = seriesHost.querySelector('.is-active');
                if (activeFrame && typeof activeFrame.scrollIntoView === 'function') {
                    activeFrame.scrollIntoView({ inline: 'center', block: 'nearest' });
                }
            }
        }
        if (stage) {
            stage.classList.toggle('has-report-rail', !!(reportHost && !reportHost.hidden));
            stage.classList.toggle('has-series-strip', !!(seriesHost && !seriesHost.hidden));
        }
    }

    function stepCoverageScreenshot(delta) {
        var s = _coverageViewerState;
        var list = (s.items && s.items.length > 0) ? s.items : (s.images || []);
        if (!s.isOpen || !list || list.length <= 1) return;
        var nextIdx = s.currentIndex + delta;
        if (nextIdx < 0 || nextIdx >= list.length) return;
        s.currentIndex = nextIdx;
        _renderCoverageViewerCurrentSlide();
    }

    function toggleCoverageScreenshotZoom() {
        var stage = document.getElementById('coverage-screenshot-stage');
        if (stage && typeof stage._toggleCoverageTransform === 'function') stage._toggleCoverageTransform();
    }

    function resetCoverageScreenshotZoom() {
        var stage = document.getElementById('coverage-screenshot-stage');
        if (stage && typeof stage._resetCoverageTransform === 'function') stage._resetCoverageTransform();
    }

    function toggleCurrentCoverageDefect(event) {
        if (event) {
            event.stopPropagation();
            event.preventDefault();
        }
        var s = _coverageViewerState;
        var list = (s.items && s.items.length > 0) ? s.items : (s.images || []);
        if (!s.isOpen || !list || list.length === 0) return;
        var cur = list[s.currentIndex];
        if (!cur) return;
        var appId = cur.appId || s.appId || _activeCoverageAppId;
        var proofId = cur.proofId || s.proofId || 0;
        var feedbackId = Number(cur.feedbackId || 0);
        var mediaIndex = cur.mediaIndex != null ? cur.mediaIndex : 0;
        if (!appId || (!proofId && !feedbackId)) return;

        var newState = toggleScreenshotDefect(appId, proofId > 0 ? proofId : 'feedback-' + feedbackId, mediaIndex);

        // Update viewer UI
        var defectBtn = document.getElementById('coverage-screenshot-defect-btn');
        var defectBadge = document.getElementById('coverage-screenshot-defect-badge');
        var imgEl = document.getElementById('coverage-screenshot-img');
        var imgWrap = imgEl ? (typeof imgEl.closest === 'function' ? imgEl.closest('.coverage-screenshot-img-wrap') : (imgEl.parentElement || null)) : null;

        if (defectBtn) {
            if (defectBtn.classList && typeof defectBtn.classList.toggle === 'function') {
                defectBtn.classList.toggle('is-defect-active', newState);
            } else if (defectBtn.classList) {
                if (newState) defectBtn.classList.add('is-defect-active');
                else defectBtn.classList.remove('is-defect-active');
            }
            if (typeof defectBtn.setAttribute === 'function') {
                defectBtn.setAttribute('aria-pressed', newState ? 'true' : 'false');
            }
        }
        if (defectBadge) {
            defectBadge.style.display = newState ? 'inline-flex' : 'none';
        }
        if (imgWrap && imgWrap.classList) {
            if (typeof imgWrap.classList.toggle === 'function') {
                imgWrap.classList.toggle('has-defect', newState);
            } else {
                if (newState) imgWrap.classList.add('has-defect');
                else imgWrap.classList.remove('has-defect');
            }
        }

        // Recompute series-level and model-level markers together. Removing one
        // flag must not hide another flagged slide in the same series.
        if (_activeCoverageData && Number(appId) === Number(_activeCoverageAppId)) refreshCoverageDimensions();
    }

    function _coverageArchiveToast(message, undo) {
        var toast = document.getElementById('coverage-archive-toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'coverage-archive-toast';
            toast.className = 'coverage-archive-toast';
            document.body.appendChild(toast);
        }
        if (toast._dismissTimer) clearTimeout(toast._dismissTimer);
        toast.replaceChildren();
        var label = document.createElement('span');
        label.textContent = message;
        toast.appendChild(label);
        if (undo) {
            var button = document.createElement('button');
            button.type = 'button';
            button.textContent = window.t('coverageArchiveToastUndo', {}, _getLang()) || ((_getLang() === 'en') ? 'Undo' : 'Отмена');
            button.onclick = function () { undo(); toast.remove(); };
            toast.appendChild(button);
        }
        toast.classList.add('is-visible');
        toast._dismissTimer = setTimeout(function () { toast.remove(); }, undo ? 5500 : 3000);
    }

    async function _saveCoverageArchive(appId, proofId, mediaIndex, isArchived, scope, feedbackId) {
        var apiBase = (window.App && window.App.API_BASE) || window.API_BASE || (typeof API_BASE !== 'undefined' ? API_BASE : '');
        var cleanBase = String(apiBase || '/api').trim().replace(/\/+$/, '');
        var initData = typeof window.getTelegramInitDataRaw === 'function'
            ? window.getTelegramInitDataRaw()
            : ((window.tg && window.tg.initData) || (window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData) || '');
        if (!initData) throw new Error('auth_required');
        var response = await fetch(cleanBase + '/projects/' + Number(appId) + '/coverage/screenshot-archive', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Telegram-Init-Data': initData },
            body: JSON.stringify({
                proof_id: Number(proofId), feedback_id: Number(feedbackId || 0), media_index: Number(mediaIndex),
                is_archived: !!isArchived, scope: scope === 'all' ? 'all' : 'current', init_data: initData
            })
        });
        var result = await response.json();
        if (!response.ok || result.status !== 'ok') throw new Error(result.code || 'archive_save_failed');
        return result;
    }

    function _applyCoverageArchiveResult(appId, scope, coverage) {
        Object.keys(_coverageMemoryCache).forEach(function (key) {
            if (key.indexOf(String(appId) + ':') === 0) delete _coverageMemoryCache[key];
        });
        if (coverage) {
            _coverageMemoryCache[String(appId) + ':' + String(scope || 'current')] = { data: coverage, timestamp: Date.now() };
            if (Number(_activeCoverageAppId) === Number(appId) && _activeCoverageScope === scope) {
                _activeCoverageData = coverage;
                var body = document.getElementById('project-coverage-body');
                if (body && document.getElementById('project-coverage-modal')?.classList.contains('active')) {
                    renderCoverageScreen(body, coverage);
                }
            }
        }
        if (typeof window.loadProjects === 'function') window.loadProjects(true);
    }

    function _reindexCoverageViewerItems(items) {
        var byModel = {};
        items.forEach(function (item) {
            if (item.isArchived) return;
            var modelKey = String(item.modelKey || item.modelName || 'unknown');
            var group = byModel[modelKey] || (byModel[modelKey] = { items: [], stacks: {} });
            group.items.push(item);
            var stackKey = String(item.proofId || 0);
            (group.stacks[stackKey] || (group.stacks[stackKey] = [])).push(item);
        });
        var modelKeys = Object.keys(byModel);
        modelKeys.forEach(function (modelKey, modelIndex) {
            var group = byModel[modelKey];
            var stackKeys = Object.keys(group.stacks);
            group.items.forEach(function (item, index) {
                item.photoIndex = index + 1;
                item.totalPhotos = group.items.length;
                item.deviceIndex = modelIndex + 1;
                item.totalDevices = modelKeys.length;
            });
            stackKeys.forEach(function (stackKey, stackIndex) {
                var stack = group.stacks[stackKey];
                stack.forEach(function (item, index) {
                    item.stackIndex = stackIndex + 1;
                    item.totalStacks = stackKeys.length;
                    item.photoInStack = index + 1;
                    item.photosInStack = stack.length;
                });
            });
        });
        items.filter(function (item) { return item.isArchived; }).forEach(function (item, index, archived) {
            item.photoIndex = index + 1;
            item.totalPhotos = archived.length;
        });
    }

    async function toggleCurrentCoverageArchive(event) {
        if (event) { event.preventDefault(); event.stopPropagation(); }
        var state = _coverageViewerState;
        if (!state.isOpen || state.archiveBusy) return;
        var items = state.items && state.items.length ? state.items : (state.images || []);
        var current = items[state.currentIndex];
        if (!current) return;
        var appId = Number(current.appId || state.appId);
        var proofId = Number(current.proofId);
        var feedbackId = proofId > 0 ? 0 : Number(current.feedbackId || 0);
        var mediaIndex = Number(current.mediaIndex || 0);
        if (!proofId && !feedbackId) return;
        var nextArchived = !current.isArchived;
        var scope = state.scope || 'current';
        state.archiveBusy = true;
        _renderCoverageViewerCurrentSlide();
        try {
            var result = await _saveCoverageArchive(appId, proofId, mediaIndex, nextArchived, scope, feedbackId);
            _applyCoverageArchiveResult(appId, scope, result.coverage);
            // Remove only this media slot; the next active slide retains its index.
            var removeIndex = items.findIndex(function (item) {
                return Number(item.proofId || 0) === proofId && (proofId > 0 || Number(item.feedbackId || 0) === feedbackId) && Number(item.mediaIndex || 0) === mediaIndex;
            });
            if (removeIndex >= 0) items.splice(removeIndex, 1);
            _reindexCoverageViewerItems(items);
            if (!items.length) {
                closeCoverageScreenshotModal();
            } else {
                state.currentIndex = Math.min(Math.max(removeIndex, 0), items.length - 1);
                _renderCoverageViewerCurrentSlide();
            }
            var lang = _getLang();
            if (nextArchived) {
                _coverageArchiveToast(window.t('coverageArchiveToastMoved', {}, lang) || (lang === 'ru' ? 'Скриншот перемещён в архив' : 'Screenshot moved to archive'), async function () {
                    try {
                        var undoResult = await _saveCoverageArchive(appId, proofId, mediaIndex, false, scope, feedbackId);
                        _applyCoverageArchiveResult(appId, scope, undoResult.coverage);
                    } catch (_) {
                        _coverageArchiveToast(window.t('coverageArchiveToastRestoreFailed', {}, lang) || (lang === 'ru' ? 'Не удалось восстановить скриншот' : 'Could not restore screenshot'));
                    }
                });
            } else {
                _coverageArchiveToast(window.t('coverageArchiveToastRestored', {}, lang) || (lang === 'ru' ? 'Скриншот возвращён из архива' : 'Screenshot restored'));
            }
        } catch (_) {
            var errorLang = _getLang();
            _coverageArchiveToast(window.t('coverageArchiveToastUpdateFailed', {}, errorLang) || (errorLang === 'ru' ? 'Не удалось изменить архив' : 'Could not update archive'));
        } finally {
            state.archiveBusy = false;
            if (state.isOpen) _renderCoverageViewerCurrentSlide();
        }
    }

    function openContinuousCoverageGallery(appId, options) {
        options = options || {};
        var safeAppId = Number(appId || _activeCoverageAppId || (typeof window !== 'undefined' && window._activeCoverageAppId) || 0);
        if (safeAppId <= 0) return;

        function launchViewerWithData(covData) {
            if (_coverageViewerState.openToken !== openToken) return;
            if (!covData) {
                closeCoverageScreenshotModal();
                openProjectCoverage(safeAppId, 'models');
                return;
            }
            tagCoverageNewModels(safeAppId, covData);
            var seenReportIds = {};
            if (options.onlyUnseenReports) {
                getProjectResultsSeenState(safeAppId).seen_reports.forEach(function (id) { seenReportIds[Number(id)] = true; });
            }
            function resultsQueueShot(shot) {
                if (!shot) return false;
                var pid = Number(shot.id || 0);
                var isInitial = !!(options.initialProofId && pid === Number(options.initialProofId));
                var flagged = options.onlyVideo ? !!shot.has_video : !!shot.has_text;
                if (!flagged && !isInitial) return false;
                if (options.onlyUnseenReports && seenReportIds[pid] && !isInitial) return false;
                return true;
            }
            if (options.onlyUnseenReports && (options.onlyText || options.onlyVideo)) {
                var hasQueued = false;
                (Array.isArray(covData.models) ? covData.models : []).forEach(function (model) {
                    (model.screenshots || []).forEach(function (shot) {
                        if (resultsQueueShot(shot)) hasQueued = true;
                    });
                });
                (Array.isArray(covData.unassigned_screenshots) ? covData.unassigned_screenshots : []).forEach(function (shot) {
                    if (resultsQueueShot(shot)) hasQueued = true;
                });
                if (!hasQueued) options.onlyUnseenReports = false;
            }

            var flatItems = [];
            if (options.archive) {
                var archived = Array.isArray(covData.archived_screenshots) ? covData.archived_screenshots : [];
                archived.forEach(function (item, index) {
                    flatItems.push({
                        appId: safeAppId,
                        proofId: Number(item.proof_id || 0),
                        feedbackId: Number(item.feedback_id || 0),
                        mediaSource: item.source_type === 'feedback' ? 'feedback' : 'proof',
                        mediaIndex: Number(item.media_index || 0),
                        modelKey: item.model_key || '',
                        modelName: item.model_name || '',
                        deviceTitle: item.model_name || '',
                        photoIndex: index + 1,
                        totalPhotos: archived.length,
                        testerName: item.tester_name || '',
                        testerUsername: item.tester_username || '',
                        day: item.day || 0,
                        isArchived: true,
                        createdAt: item.created_at || '',
                        fullUrl: item.file_id ? _getCoverageMediaUrl(item.file_id) : '',
                        thumbUrl: item.file_id ? _getCoverageMediaUrl(item.file_id) : ''
                    });
                });
            } else {
            var models = Array.isArray(covData.models) ? covData.models.slice() : [];
            var unassignedShots = Array.isArray(covData.unassigned_screenshots) ? covData.unassigned_screenshots : [];
            if (unassignedShots.length && (options.onlyText || options.onlyVideo || options.initialProofId)) {
                var includeUnassigned = unassignedShots.some(function (s) {
                    if (!s) return false;
                    if (options.initialProofId && Number(s.id) === Number(options.initialProofId)) return true;
                    return (options.onlyText || options.onlyVideo) && resultsQueueShot(s);
                });
                if (includeUnassigned) {
                    models.push({
                        model_name: lang === 'ru' ? 'Устройство не указано' : 'Unknown device',
                        model_key: '__unknown_device__',
                        android_versions: [],
                        android_major_versions: [],
                        screenshots: unassignedShots,
                        testers: Array.isArray(covData.unassigned_testers) ? covData.unassigned_testers : [],
                        feedback_items: [],
                        in_current_iteration: true,
                    });
                }
            }
            var aggregated = aggregateModelStacks(models);

            if (options.modelKey) {
                aggregated = aggregated.filter(function (m) { return String(m.model_key) === String(options.modelKey); });
            }

            if (options.onlyNew) {
                aggregated = aggregated.filter(function (m) {
                    if ((m.screenshots || []).some(function (s) {
                        return (options.initialProofId && Number(s.id) === Number(options.initialProofId)) ||
                            (options.initialFeedbackId && Number(s.feedback_id) === Number(options.initialFeedbackId));
                    })) return true;
                    return !!m.is_new;
                });
            } else if (options.onlyDefects) {
                aggregated = aggregated.filter(function (m) {
                    if ((m.screenshots || []).some(function (s) {
                        return (options.initialProofId && Number(s.id) === Number(options.initialProofId)) ||
                            (options.initialFeedbackId && Number(s.feedback_id) === Number(options.initialFeedbackId));
                    })) return true;
                    return (m.screenshots || []).some(function (s) {
                        return (s.media_items || []).some(function (item, index) {
                            return isScreenshotDefect(safeAppId, coverageMediaDefectId(s), item && item.media_index != null ? item.media_index : index);
                        });
                    });
                });
            } else if (options.onlyText || options.onlyVideo) {
                aggregated = aggregated.filter(function (m) {
                    return (m.screenshots || []).some(resultsQueueShot);
                });
            } else if (options.onlyFeedback) {
                aggregated = aggregated.filter(function (m) {
                    return (m.screenshots || []).some(function (s) {
                        return (options.initialProofId && Number(s.id) === Number(options.initialProofId)) ||
                            (options.initialFeedbackId && Number(s.feedback_id) === Number(options.initialFeedbackId)) ||
                            !!(s && (s.has_bug || s.has_idea || s.proof_type === 'bug' || s.proof_type === 'idea'));
                    });
                });
            }

            // Filter to models that actually have screenshots
            var modelsWithScreenshots = aggregated.filter(function (m) {
                return Array.isArray(m.screenshots) && m.screenshots.length > 0;
            });

            if (modelsWithScreenshots.length === 0) {
                closeCoverageScreenshotModal();
                openProjectCoverage(safeAppId, 'models', { focusNewModel: !!options.onlyNew });
                return;
            }

            var totalDevices = modelsWithScreenshots.length;
            modelsWithScreenshots.forEach(function (m, devIdx) {
                var deviceIndex = devIdx + 1; // 1-based
                var brand = m.brand || extractDeviceBrand(m.model_name);
                var rawAv = (m.android_versions && m.android_versions[0]) || '';
                var matchAv = String(rawAv).match(/(?:android\s*)?(\d+)/i);
                var osPart = matchAv ? ('Android ' + matchAv[1]) : (rawAv ? ('Android ' + String(rawAv).replace(/^Android\s*/i, '').trim()) : '');

                var devTitle = m.model_name || '';
                if (brand && devTitle.toLowerCase().indexOf(brand.toLowerCase()) === -1) {
                    devTitle = brand + ' ' + devTitle;
                }
                if (osPart) {
                    devTitle = devTitle + ' · ' + osPart;
                }

                var devScreenshots = (m.screenshots || []).filter(function (s) {
                    if (!s) return false;
                    if (options.onlyText || options.onlyVideo) return resultsQueueShot(s);
                    if (options.initialProofId && Number(s.id) === Number(options.initialProofId)) return true;
                    if (options.initialFeedbackId && Number(s.feedback_id) === Number(options.initialFeedbackId)) return true;
                    if (options.onlyFeedback) return !!(s.has_bug || s.has_idea || s.proof_type === 'bug' || s.proof_type === 'idea');
                    return true;
                });
                var devTotalPhotos = 0;
                devScreenshots.forEach(function (s) {
                    var count = Number(s.image_count || (s.media_items && s.media_items.length) || 1);
                    devTotalPhotos += count;
                });

                var currentPhotoOnDevice = 0;
                devScreenshots.forEach(function (s, stackIdx) {
                    var proofId = Number(s.id);
                    var feedbackId = s.media_source === 'feedback' ? Number(s.feedback_id || 0) : 0;
                    var imgCount = Number(s.image_count || (s.media_items && s.media_items.length) || 1);
                    var mediaItems = Array.isArray(s.media_items) ? s.media_items : [];
                    var tester = (m.testers || []).find(function (t) { return Number(t.tester_id || 0) === Number(s.tester_id || 0); }) || {};
                    var person = resolveCoverageTester(safeAppId, Number(s.tester_id || tester.tester_id || 0), s, tester);
                    var feedback = (m.feedback_items || []).find(function (fb) { return Number(fb.id) === Number(s.feedback_id || 0) || (Number(fb.proof_id) > 0 && Number(fb.proof_id) === proofId); }) || {};
                    var screenshotVersion = s.android_version || tester.android_version || rawAv;
                    var screenshotTitle = devTitle.replace(/ · Android .*$/, '');
                    if (screenshotVersion) screenshotTitle += ' · Android ' + String(screenshotVersion).replace(/^Android\s*/i, '');

                    for (var mi = 0; mi < imgCount; mi++) {
                        currentPhotoOnDevice++;
                        var itemMedia = mediaItems[mi] || {};
                        var originalMediaIndex = itemMedia.media_index != null ? Number(itemMedia.media_index) : mi;

                        flatItems.push({
                            appId: safeAppId,
                            proofId: proofId,
                            feedbackId: feedbackId,
                            mediaSource: feedbackId > 0 ? 'feedback' : 'proof',
                            mediaIndex: originalMediaIndex,
                            modelKey: m.model_key,
                            isNew: !!m.is_new,
                            modelName: m.model_name,
                            brand: brand,
                            androidVersion: screenshotVersion,
                            deviceTitle: screenshotTitle,
                            deviceIndex: deviceIndex,
                            totalDevices: totalDevices,
                            photoIndex: currentPhotoOnDevice,
                            totalPhotos: devTotalPhotos,
                            stackIndex: stackIdx + 1,
                            totalStacks: devScreenshots.length,
                            photoInStack: mi + 1,
                            photosInStack: imgCount,
                            overallIndex: flatItems.length,
                            testerId: Number(s.tester_id || tester.tester_id || 0),
                            testerName: person.testerName,
                            testerUsername: person.testerUsername,
                            testerFullName: person.testerFullName,
                            day: s.day || 0,
                            note: String(s.note || ''),
                            hasVideo: !!s.has_video,
                            width: Number(itemMedia.width || 0),
                            height: Number(itemMedia.height || 0),
                            mimeType: String(itemMedia.mime_type || ''),
                            hasBug: !!(s.has_bug || s.proof_type === 'bug'),
                            hasIdea: !!(s.has_idea || s.proof_type === 'idea'),
                            proofType: s.proof_type || (s.has_bug ? 'bug' : (s.has_idea ? 'idea' : 'screenshot')),
                            feedbackId: s.feedback_id || feedback.id || null,
                            feedbackText: feedback.text || '',
                            feedbackStatus: feedback.status || '',
                            fullUrl: itemMedia.file_id ? _getCoverageMediaUrl(itemMedia.file_id) : '',
                            thumbUrl: itemMedia.thumb_file_id ? _getCoverageMediaUrl(itemMedia.thumb_file_id) : (itemMedia.file_id ? _getCoverageMediaUrl(itemMedia.file_id) : '')
                        });
                    }
                });
            });
            }

            if ((options.onlyText || options.onlyVideo) && flatItems.length) {
                var reportOrder = [];
                var reportPos = {};
                flatItems.forEach(function (item) {
                    var key = String(item.proofId || 0);
                    if (reportPos[key] == null) {
                        reportPos[key] = reportOrder.length;
                        reportOrder.push(key);
                    }
                    item.reportKey = key;
                    item.reportIndex = reportPos[key] + 1;
                });
                flatItems.forEach(function (item) { item.totalReports = reportOrder.length; });
            }

            if (flatItems.length === 0) {
                closeCoverageScreenshotModal();
                openProjectCoverage(safeAppId, 'models');
                return;
            }

            var startIdx = 0;
            if (options.initialProofId || options.initialFeedbackId) {
                var foundIdx = flatItems.findIndex(function (it) {
                    var matchesSource = Number(options.initialProofId || 0) > 0
                        ? Number(it.proofId) === Number(options.initialProofId)
                        : Number(it.feedbackId || 0) === Number(options.initialFeedbackId || 0);
                    return matchesSource &&
                        Number(it.mediaIndex || 0) === Number(options.initialMediaIndex || 0);
                });
                if (foundIdx >= 0) startIdx = foundIdx;
            }

            _coverageViewerState.isOpen = true;
            _coverageViewerState.isContinuous = true;
            _coverageViewerState.seriesStrip = false;
            _coverageViewerState.isArchiveViewer = !!options.archive;
            _coverageViewerState.scope = covData.scope || 'current';
            _coverageViewerState.appId = safeAppId;
            _coverageViewerState.proofId = 0;
            _coverageViewerState.hasBug = false;
            _coverageViewerState.hasIdea = false;
            _coverageViewerState.items = flatItems;
            _coverageViewerState.images = flatItems;
            _coverageViewerState.currentIndex = startIdx;

            _ensureCoverageScreenshotModal();
            _renderCoverageViewerCurrentSlide();

            var modal = document.getElementById('coverage-screenshot-modal');
            if (modal) {
                modal.classList.add('active');
                if (typeof syncTelegramBackButton === 'function') syncTelegramBackButton();
            }

            // Mark the displayed model only after its image has actually loaded.
        }

        var openToken = (_coverageViewerState.openToken || 0) + 1;
        _coverageViewerState.openToken = openToken;
        showCoverageViewerShell();

        function coverageHasProof(data, proofId) {
            if (!data || !proofId) return true;
            var targetId = Number(proofId);
            var inModels = (Array.isArray(data.models) ? data.models : []).some(function (m) {
                return (m.screenshots || []).some(function (s) { return Number(s && s.id || 0) === targetId; });
            });
            if (inModels) return true;
            return (Array.isArray(data.unassigned_screenshots) ? data.unassigned_screenshots : []).some(function (s) {
                return Number(s && s.id || 0) === targetId;
            });
        }
        var viewerScope = options.scope || (Number(_activeCoverageAppId) === safeAppId ? _activeCoverageScope : 'current') || 'current';
        var cacheKey = String(safeAppId) + ':' + String(viewerScope);
        var cached = _coverageMemoryCache && _coverageMemoryCache[cacheKey];
        var wantedProofId = Number(options.initialProofId || 0);
        if (_activeCoverageData && Number(_activeCoverageAppId) === safeAppId && coverageHasProof(_activeCoverageData, wantedProofId)) {
            launchViewerWithData(_activeCoverageData);
        } else if (cached && cached.data && coverageHasProof(cached.data, wantedProofId)) {
            launchViewerWithData(cached.data);
        } else {
            fetchProjectCoverage(safeAppId, viewerScope).then(function (data) {
                _coverageMemoryCache[cacheKey] = { data: data, timestamp: Date.now() };
                launchViewerWithData(data);
            }).catch(function () {
                if (_coverageViewerState.openToken !== openToken) return;
                closeCoverageScreenshotModal();
                openProjectCoverage(safeAppId, 'models');
            });
        }
    }

    function showCoverageViewerShell() {
        _coverageViewerState.isOpen = true;
        _coverageViewerState.seriesStrip = false;
        _coverageViewerState.items = [];
        _coverageViewerState.images = [];
        _ensureCoverageScreenshotModal();
        var lang = _getLang();
        var title = document.getElementById('coverage-screenshot-title');
        var subtitle = document.getElementById('coverage-screenshot-subtitle');
        var img = document.getElementById('coverage-screenshot-img');
        var spinner = document.getElementById('coverage-screenshot-spinner');
        if (title) title.textContent = lang === 'ru' ? 'Загрузка…' : 'Loading…';
        if (subtitle) subtitle.textContent = '';
        if (img) {
            img.removeAttribute('src');
            img.style.opacity = '0';
        }
        if (spinner) spinner.style.display = 'block';
        ['coverage-screenshot-prev', 'coverage-screenshot-next', 'coverage-screenshot-dots', 'coverage-screenshot-series-btn'].forEach(function (id) {
            var node = document.getElementById(id);
            if (!node) return;
            if (node.hidden !== undefined && id === 'coverage-screenshot-series-btn') node.hidden = true;
            else node.style.display = 'none';
        });
        var modal = document.getElementById('coverage-screenshot-modal');
        if (modal) {
            modal.classList.add('active');
            if (typeof syncTelegramBackButton === 'function') syncTelegramBackButton();
        }
        _renderCoverageViewerRails();
    }

    function closeCoverageScreenshotModal(event) {
        if (event && event.target && event.target !== document.getElementById('coverage-screenshot-modal')) return;
        var modal = document.getElementById('coverage-screenshot-modal');
        if (modal) modal.classList.remove('active');
        var wasContinuous = _coverageViewerState.isContinuous;
        var curAppId = _coverageViewerState.appId || _activeCoverageAppId;
        _coverageViewerState.openToken = (_coverageViewerState.openToken || 0) + 1;
        _coverageViewerState.isOpen = false;
        _coverageViewerState.isContinuous = false;
        _coverageViewerState.isArchiveViewer = false;
        _coverageViewerState.seriesStrip = false;
        _coverageViewerState.items = [];
        _coverageViewerState.images = [];
        _renderCoverageViewerRails();
        var imgEl = document.getElementById('coverage-screenshot-img');
        if (imgEl) {
            resetCoverageScreenshotZoom();
            imgEl.classList.remove('is-zoomed', 'is-gesturing');
            imgEl.src = '';
        }
        clearTimeout(_coverageViewerState.loadTimeout);
        if (Number(_activeCoverageAppId) === Number(curAppId) && _activeCoverageData) {
            tagCoverageNewModels(curAppId, _activeCoverageData);
            var coverageModal = document.getElementById('project-coverage-modal');
            var coverageBody = document.getElementById('project-coverage-body');
            if (coverageBody && typeof coverageBody.querySelector === 'function' && coverageModal && coverageModal.classList.contains('active')) {
                var scrollBody = coverageBody.querySelector('.coverage-body');
                var scrollTop = scrollBody ? scrollBody.scrollTop : 0;
                renderCoverageScreen(coverageBody, _activeCoverageData);
                var refreshedBody = coverageBody.querySelector('.coverage-body');
                if (refreshedBody) refreshedBody.scrollTop = scrollTop;
            }
        }
        if (typeof syncTelegramBackButton === 'function') syncTelegramBackButton();
    }

    function openCoverageScreenshotPreview(proofId, imageCount, event) {
        if (event) {
            event.stopPropagation();
            event.preventDefault();
        }
        var targetProofId = Number(proofId || 0);
        if (targetProofId <= 0) return;

        // Find proof in _activeCoverageData
        var foundScreenshot = null;
        var foundModel = null;
        if (_activeCoverageData && Array.isArray(_activeCoverageData.models)) {
            for (var mIdx = 0; mIdx < _activeCoverageData.models.length; mIdx++) {
                var m = _activeCoverageData.models[mIdx];
                if (Array.isArray(m.screenshots)) {
                    for (var sIdx = 0; sIdx < m.screenshots.length; sIdx++) {
                        if (Number(m.screenshots[sIdx].id) === targetProofId) {
                            foundScreenshot = m.screenshots[sIdx];
                            foundModel = m;
                            break;
                        }
                    }
                }
                if (foundScreenshot) break;
            }
        }

        var day = foundScreenshot ? (foundScreenshot.day || 0) : 0;
        var testerName = foundScreenshot ? (foundScreenshot.tester_name || '') : '';
        var hasBug = foundScreenshot ? !!foundScreenshot.has_bug : false;
        var modelName = foundModel ? (foundModel.model_name || '') : '';

        var tObj = (foundModel && (foundModel.testers || []).find(function (t) {
            return Number(t.tester_id || 0) === Number(foundScreenshot && foundScreenshot.tester_id || 0);
        })) || (foundModel && (foundModel.testers || []).length === 1 ? foundModel.testers[0] : {});
        var rawAv = (foundScreenshot && foundScreenshot.android_version) || tObj.android_version || (foundModel && foundModel.android_versions && foundModel.android_versions[0]) || '';
        var matchAv = String(rawAv).match(/(?:android\s*)?(\d+)/i);
        var osPart = matchAv ? ('A' + matchAv[1]) : (rawAv ? String(rawAv).trim() : '');

        var subParts = [day ? ('D' + day) : '', osPart, testerName].filter(Boolean);

        // If openCheckinProofOverview is available and not in coverage screenshot mode
        var coverageTesterId = Number(foundScreenshot && foundScreenshot.tester_id || tObj && tObj.tester_id || 0);
        if (typeof window.openCheckinProofOverview === 'function' && !document.getElementById('coverage-screenshot-modal')) {
            window.openCheckinProofOverview(targetProofId, {
                appId: Number(_activeCoverageAppId || 0),
                testerId: coverageTesterId,
                imageCount: Number(imageCount || 1),
                modelName: modelName,
                title: modelName || (testerName || (day ? ('D' + day) : 'Скриншот')),
                subtitle: subParts.join(' · ')
            });
            return;
        }

        var images = [];
        if (foundScreenshot) {
            day = foundScreenshot.day || 0;
            testerName = foundScreenshot.tester_name || '';
            hasBug = !!foundScreenshot.has_bug;
            var mediaList = foundScreenshot.media_items || [];
            if (mediaList.length > 0) {
                images = mediaList.map(function (item, idx) {
                    var fullFileId = item.file_id || item.thumb_file_id || '';
                    var thumbFileId = item.thumb_file_id || item.file_id || '';
                    return {
                        appId: _activeCoverageAppId,
                        proofId: targetProofId,
                        mediaIndex: item.media_index != null ? Number(item.media_index) : idx,
                        fullUrl: _getCoverageMediaUrl(fullFileId),
                        thumbUrl: _getCoverageMediaUrl(thumbFileId),
                        width: item.width,
                        height: item.height,
                        day: day,
                        note: String(foundScreenshot.note || ''),
                        hasVideo: !!foundScreenshot.has_video,
                        mimeType: String(item.mime_type || ''),
                        testerId: coverageTesterId,
                        testerName: testerName,
                        hasBug: hasBug,
                        modelName: modelName,
                        totalPhotos: mediaList.length,
                        photoIndex: idx + 1,
                        photosInStack: mediaList.length,
                        photoInStack: idx + 1,
                        totalDevices: 1,
                        deviceIndex: 1
                    };
                });
            }
        }

        // If no images found in coverage payload, fallback to legacy viewer if available
        if (images.length === 0) {
            if (typeof window.openCheckinProofOverview === 'function') {
                window.openCheckinProofOverview(targetProofId, {
                    appId: Number(_activeCoverageAppId || 0),
                    testerId: coverageTesterId,
                    imageCount: Number(imageCount || 1)
                });
                return;
            } else if (typeof window.openCheckinProofPreview === 'function') {
                window.openCheckinProofPreview(targetProofId, 0, {
                    appId: Number(_activeCoverageAppId || 0),
                    testerId: coverageTesterId
                });
                return;
            }
            return;
        }

        _coverageViewerState.isOpen = true;
        _coverageViewerState.isContinuous = false;
        _coverageViewerState.isArchiveViewer = false;
        _coverageViewerState.scope = _activeCoverageScope || 'current';
        _coverageViewerState.appId = _activeCoverageAppId;
        _coverageViewerState.proofId = targetProofId;
        _coverageViewerState.items = images;
        _coverageViewerState.images = images;
        _coverageViewerState.currentIndex = 0;
        _coverageViewerState.day = day;
        _coverageViewerState.modelName = modelName;
        _coverageViewerState.testerName = testerName;
        _coverageViewerState.hasBug = hasBug;

        _ensureCoverageScreenshotModal();
        _renderCoverageViewerCurrentSlide();

        var modal = document.getElementById('coverage-screenshot-modal');
        if (modal) {
            modal.classList.add('active');
            if (typeof syncTelegramBackButton === 'function') syncTelegramBackButton();
        }
    }

    // ── Public API exports on window ──

    window.ProjectResults = {
        buildBlock: buildProjectResultsBlock,
        buildCollapsed: buildProjectResultsCollapsed,
        openCoverage: openProjectCoverage,
        markSeen: markProjectCoverageSeen,
        getUnseenCounts: getProjectCoverageUnseenCounts,
        refreshCard: refreshProjectResultsCard,
        openContinuousGallery: openContinuousCoverageGallery,
        toggleDefect: toggleScreenshotDefect,
        isDefect: isScreenshotDefect
    };

    window.buildProjectResultsBlock = buildProjectResultsBlock;
    window.buildProjectResultsCollapsed = buildProjectResultsCollapsed;
    window.openProjectCoverage = openProjectCoverage;
    window.closeProjectCoverageModal = closeProjectCoverageModal;
    window.openProjectResultsFeedback = openProjectResultsFeedback;
    window.openProjectResultsReport = openProjectResultsReport;
    window.buildProjectExperienceTile = function(project) {
        var appId=Number(project.app_id||project.id),slot=document.querySelector('[data-live-experience="'+appId+'"]');
        return resultTile(LiveProjectMetrics.experienceIndicator(project),!!slot?.querySelector('.is-new-group-end'),window.t('pcResultsTotalShort',{},_getLang()));
    };
    window.pcSyncResultsStripMask = function (strip) {
        if (!strip || !strip.classList.contains('is-overflow')) return;
        strip.classList.toggle('has-more', strip.scrollWidth - strip.clientWidth - strip.scrollLeft > 8);
    };
    window.openCoverageFeedbackViewer = openCoverageFeedbackViewer;
    window.processCoverageViewerFeedback = processCoverageViewerFeedback;
    window.openCoverageViewerSeries = openCoverageViewerSeries;
    window.jumpCoverageScreenshot = jumpCoverageScreenshot;
    window.openCoverageViewerOriginal = openCoverageViewerOriginal;
    window.rewardCoverageViewerTester = rewardCoverageViewerTester;
    window.retryCoverageScreenshot = retryCoverageScreenshot;
    window.toggleCoverageScope = toggleCoverageScope;
    window.switchCoverageTab = switchCoverageTab;
    window.selectCoverageBrand = selectCoverageBrand;
    window.selectCoverageCountry = selectCoverageCountry;
    window.toggleCoverageCountryFilter = toggleCoverageCountryFilter;
    window.selectCoverageAndroid = selectCoverageAndroid;
    window.clearCoverageDimensions = clearCoverageDimensions;
    window.toggleCoverageBrandFilter = toggleCoverageBrandFilter;
    window.toggleCoverageModelExpand = toggleCoverageModelExpand;
    window.openCoverageModel = openCoverageModel;
    window.openCoverageModelGallery = openCoverageModelGallery;
    window.openCoverageTesterChat = openCoverageTesterChat;
    window.openCoverageScreenshotPreview = openCoverageScreenshotPreview;
    window.closeCoverageScreenshotModal = closeCoverageScreenshotModal;
    window.stepCoverageScreenshot = stepCoverageScreenshot;
    window.toggleCoverageScreenshotZoom = toggleCoverageScreenshotZoom;
    window.resetCoverageScreenshotZoom = resetCoverageScreenshotZoom;
    window.openContinuousCoverageGallery = openContinuousCoverageGallery;
    window.toggleCurrentCoverageDefect = toggleCurrentCoverageDefect;
    window.toggleCurrentCoverageArchive = toggleCurrentCoverageArchive;
    window.selectCoverageModelFilter = selectCoverageModelFilter;
    window.isScreenshotDefect = isScreenshotDefect;
    window.markProjectCoverageSeen = markProjectCoverageSeen;
    window.markAllCoverageViewed = markAllCoverageViewed;
    window.markCoverageCountryViewed = markCoverageCountryViewed;

})();
