/* Phase 5.2 — js/app-api.js (structural split from app.js) */
/* fetch/cache/throttle/in-flight/polling + project CRUD & visibility API */
/* Depends on globals from js/app-config.js (state, cache keys, constants). */
function hasThrottleWindowPassed(feedKey) {
    return (Date.now() - (_lastFetchTimes[feedKey] || 0)) >= MARKET_FETCH_THROTTLE_MS;
}

function markMarketFetchSuccess(feedKey) {
    _lastFetchTimes[feedKey] = Date.now();
}

function resetMarketFetchThrottle() {
    _lastFetchTimes.mutual = 0;
    _lastFetchTimes.bounty = 0;
}

function isTabCurrentlyActive(tabName) {
    var tab = document.getElementById('tab-' + tabName);
    return !!(tab && tab.classList.contains('active'));
}

function runWhenIdle(task, timeoutMs) {
    if (typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(function() {
            task();
        }, { timeout: timeoutMs || 1000 });
        return;
    }
    setTimeout(task, Math.min(timeoutMs || 1000, 250));
}

var _testsListRefreshCount = 0;
var _testsRefreshIndicatorVisible = false;
var _testsRefreshIndicatorTimer = null;
var _projectsViewDirty = true;
var _testsViewDirty = true;
var _archivedProjectsViewDirty = true;
var _archivedProjectsLoadedOnce = false;
var _archivedProjectsInFlight = false;

function updateProjectsRefreshUi() {
    var list = document.getElementById('projects-list');
    var isListRefreshing = (_backgroundSyncState.projects || 0) > 0;

    if (list) {
        list.classList.toggle('is-refreshing', isListRefreshing);
        list.setAttribute('aria-busy', isListRefreshing ? 'true' : 'false');
    }

    var tab = document.getElementById('tab-projects');
    if (tab) tab.classList.toggle('has-project-refresh', isListRefreshing);
}

function markProjectsViewDirty() {
    _projectsViewDirty = true;
}

function markProjectsViewClean() {
    _projectsViewDirty = false;
}

function markTestsViewDirty() {
    _testsViewDirty = true;
}

function markTestsViewClean() {
    _testsViewDirty = false;
}

function markArchivedProjectsViewDirty() {
    _archivedProjectsViewDirty = true;
}

function markArchivedProjectsViewClean() {
    _archivedProjectsViewDirty = false;
}

function reconcileProjectsView() {
    if (!isTabCurrentlyActive('projects')) return;
    if (_projectsViewDirty) renderProjects();
    if (_archivedProjectsViewDirty) renderArchivedProjects();
}

function reconcileTestsView() {
    if (!isTabCurrentlyActive('tests')) return;
    if (_testsViewDirty) renderTests();
}

window.updateProjectsRefreshUi = updateProjectsRefreshUi;
window.markProjectsViewDirty = markProjectsViewDirty;
window.markProjectsViewClean = markProjectsViewClean;
window.markTestsViewDirty = markTestsViewDirty;
window.markTestsViewClean = markTestsViewClean;
window.markArchivedProjectsViewDirty = markArchivedProjectsViewDirty;
window.markArchivedProjectsViewClean = markArchivedProjectsViewClean;
window.reconcileProjectsView = reconcileProjectsView;
window.reconcileTestsView = reconcileTestsView;

function refreshVisibleProjects(force) {
    if (document.hidden || !isTabCurrentlyActive('projects')) return Promise.resolve();
    // Detail data is revalidated independently, but ProjectToday keeps the last
    // painted snapshot and only touches the card when the response is different.
    _refreshProjectActivityData(myProjects, true);
    var jobs = [];
    if (typeof loadProjects === 'function') {
        jobs.push(loadProjects(true, !!force));
    }
    if (typeof loadArchivedProjects === 'function') {
        jobs.push(loadArchivedProjects({ background: true, silent: true, force: !!force }));
    }
    return Promise.all(jobs);
}

window.refreshVisibleProjects = refreshVisibleProjects;

function updateTestsRefreshUi() {
    var refreshing = _testsListRefreshCount > 0;
    var showIndicator = refreshing && _testsRefreshIndicatorVisible;
    var tab = document.getElementById('tab-tests');
    var list = document.getElementById('my-tests-list');
    if (tab) tab.classList.toggle('is-tests-refreshing', showIndicator);
    if (list) list.setAttribute('aria-busy', refreshing ? 'true' : 'false');
}

function beginTestsListRefresh() {
    _testsListRefreshCount += 1;
    if (_testsListRefreshCount === 1) {
        _testsRefreshIndicatorVisible = false;
        if (_testsRefreshIndicatorTimer) window.clearTimeout(_testsRefreshIndicatorTimer);
        _testsRefreshIndicatorTimer = window.setTimeout(function() {
            _testsRefreshIndicatorTimer = null;
            if (_testsListRefreshCount > 0) {
                _testsRefreshIndicatorVisible = true;
                updateTestsRefreshUi();
            }
        }, 450);
    }
    updateTestsRefreshUi();
}

function endTestsListRefresh() {
    _testsListRefreshCount = Math.max(0, _testsListRefreshCount - 1);
    if (_testsListRefreshCount === 0) {
        if (_testsRefreshIndicatorTimer) window.clearTimeout(_testsRefreshIndicatorTimer);
        _testsRefreshIndicatorTimer = null;
        _testsRefreshIndicatorVisible = false;
    }
    updateTestsRefreshUi();
}

function refreshVisibleTests(options) {
    var opts = options || {};
    if (document.hidden || !isTabCurrentlyActive('tests')) return Promise.resolve();
    var jobs = [];
    if (typeof loadTasks === 'function') jobs.push(loadTasks(true));
    if (opts.contentOnly !== true) {
        if (typeof loadIncomingOffers === 'function') jobs.push(loadIncomingOffers({ background: true }));
        if (typeof loadBountyApplications === 'function') jobs.push(loadBountyApplications({ background: true }));
        if (typeof loadReliabilitySummary === 'function') jobs.push(loadReliabilitySummary(true));
        if (typeof loadReliabilityBreakdown === 'function') jobs.push(loadReliabilityBreakdown(true));
    }
    return Promise.all(jobs);
}

window.updateTestsRefreshUi = updateTestsRefreshUi;
window.refreshVisibleTests = refreshVisibleTests;

function updateBackgroundSyncUi() {
    var hasAnySync = Object.keys(_backgroundSyncState).some(function(key) {
        return (_backgroundSyncState[key] || 0) > 0;
    });
    var bar = document.getElementById('background-sync-bar');
    if (bar) {
        bar.classList.toggle('hidden', !hasAnySync);
    }

    var testsDot = document.getElementById('nav-sync-tests');
    var projectsDot = document.getElementById('nav-sync-projects');
    var marketDot = document.getElementById('nav-sync-market');
    if (testsDot) testsDot.classList.toggle('hidden', (_backgroundSyncState.tests || 0) === 0);
    if (projectsDot) projectsDot.classList.toggle('hidden', (_backgroundSyncState.projects || 0) === 0);
    if (marketDot) marketDot.classList.toggle('hidden', (_backgroundSyncState.market || 0) === 0);
    updateProjectsRefreshUi();
}

function beginBackgroundSync(scope) {
    _backgroundSyncState[scope] = (_backgroundSyncState[scope] || 0) + 1;
    updateBackgroundSyncUi();
}

function endBackgroundSync(scope) {
    _backgroundSyncState[scope] = Math.max(0, (_backgroundSyncState[scope] || 0) - 1);
    updateBackgroundSyncUi();
}

function getMarketCache() {
    if (marketCache) return marketCache;
    try {
        const raw = localStorage.getItem(MARKET_CACHE_KEY);
        if (!raw) return null;
        marketCache = JSON.parse(raw);
        return marketCache;
    } catch (e) {
        marketCache = null;
        return null;
    }
}

function hydrateMarketFromCache() {
    const cached = getMarketCache();
    if (!cached) return false;

    if (cached.mutual) {
        mutualSeeking = Array.isArray(cached.mutual.seeking) ? cached.mutual.seeking : [];
        mutualPrelaunch = Array.isArray(cached.mutual.prelaunch) ? cached.mutual.prelaunch : [];
        mutualIsolated = Array.isArray(cached.mutual.isolated) ? cached.mutual.isolated : [];
        mutualReturns = Array.isArray(cached.mutual.returns) ? cached.mutual.returns : [];
    }
    if (cached.bounty) {
        bountyContracts = Array.isArray(cached.bounty.contracts) ? cached.bounty.contracts : [];
    }
    return true;
}

function getMarketFeedState(feedKey) {
    return _marketFeedState[feedKey] || { confirmedEmpty: false, emptyStreak: 0 };
}

function normalizeGuestProjectsFilterLang(value) {
    const raw = String(value || '').trim();
    if (!raw) return 'ALL';
    if (raw.toUpperCase() === 'ALL') return 'ALL';
    const normalized = raw.toLowerCase();
    return /^[a-z]{2,3}(?:-[a-z]{2,4})?$/.test(normalized) ? normalized : 'ALL';
}

function normalizeGuestProjectAvailableLangs(values) {
    const seen = new Set();
    return (Array.isArray(values) ? values : []).reduce(function(result, value) {
        const normalized = normalizeGuestProjectsFilterLang(value);
        if (normalized === 'ALL' || seen.has(normalized)) {
            return result;
        }
        seen.add(normalized);
        result.push(normalized);
        return result;
    }, []).sort();
}

function getGuestProjectAvailableLangs() {
    return Array.isArray(_guestProjectsAvailableLangs) ? _guestProjectsAvailableLangs.slice() : [];
}

function setGuestProjectAvailableLangs(values) {
    _guestProjectsAvailableLangs = normalizeGuestProjectAvailableLangs(values);
}

function _guestProjectFiltersMatch(cachedFilters, liveFilters) {
    return normalizeGuestProjectsFilterLang(cachedFilters && cachedFilters.lang) === normalizeGuestProjectsFilterLang(liveFilters && liveFilters.lang)
        && String((cachedFilters && cachedFilters.category) || 'ALL').toUpperCase() === String((liveFilters && liveFilters.category) || 'ALL').toUpperCase();
}

function _applyGuestProjectsPayload(payload) {
    guestProjects = Array.isArray(payload && payload.items) ? payload.items : [];
    _guestProjectsTotalCount = Number((payload && (payload.total != null ? payload.total : payload.count)) || guestProjects.length);
    setGuestProjectAvailableLangs(payload && payload.available_langs);

    var currentFilters = (typeof _guestProjectsFilters !== 'undefined' && _guestProjectsFilters) ? _guestProjectsFilters : { lang: 'ALL', category: 'ALL' };
    const selectedLang = normalizeGuestProjectsFilterLang(currentFilters.lang);
    return selectedLang === 'ALL' || _guestProjectsAvailableLangs.includes(selectedLang);
}

function getGuestProjectsCache() {
    try {
        const raw = localStorage.getItem(GUEST_PROJECTS_CACHE_KEY);
        if (!raw) return null;
        return JSON.parse(raw);
    } catch (error) {
        return null;
    }
}

function setGuestProjectsCache(payload) {
    try {
        localStorage.setItem(GUEST_PROJECTS_CACHE_KEY, JSON.stringify(payload || {}));
    } catch (error) {
        console.warn('Failed to cache guest projects:', error);
    }
}

function getExternalCountsCache() {
    try {
        const raw = localStorage.getItem(EXTERNAL_COUNTS_CACHE_KEY);
        if (!raw) return null;
        return JSON.parse(raw);
    } catch (error) {
        return null;
    }
}

function setExternalCountsCache(payload) {
    try {
        localStorage.setItem(EXTERNAL_COUNTS_CACHE_KEY, JSON.stringify(payload || {}));
    } catch (error) {
        console.warn('Failed to cache external counts:', error);
    }
}

function _normalizeExternalCountsPayload(payload, fallbackPayload) {
    const fallback = fallbackPayload || {};
    var guestCount = Math.max(0, Number((payload && payload.guest_projects_count) || 0));
    var leadsCount = Math.max(0, Number((payload && payload.leads_count) || 0));
    var fallbackGuestCount = Math.max(0, Number(fallback.guest_projects_count || 0));
    var fallbackLeadsCount = Math.max(0, Number(fallback.leads_count || 0));
    var updatedAt = Math.max(0, Number((payload && payload.updated_at) || 0));

    if (guestCount <= 0 && fallbackGuestCount > 0) {
        guestCount = fallbackGuestCount;
    }
    if (leadsCount <= 0 && fallbackLeadsCount > 0) {
        leadsCount = fallbackLeadsCount;
    }

    return {
        guest_projects_count: guestCount,
        leads_count: leadsCount,
        updated_at: updatedAt || Date.now(),
    };
}

function _applyExternalCountsPayload(payload, fallbackPayload) {
    _externalCounts = _normalizeExternalCountsPayload(payload, fallbackPayload);
    window.__guestTestsLeadsCount = Number(_externalCounts.leads_count || 0);
    if (Number(_externalCounts.guest_projects_count || 0) > 0 || Number(_externalCounts.leads_count || 0) > 0) {
        _externalCountsLoadedOnce = true;
        setExternalCountsCache(_externalCounts);
    }
    return Object.assign({}, _externalCounts);
}

function _hydrateExternalCountsFromCache() {
    const cached = getExternalCountsCache();
    if (!cached) {
        return false;
    }
    _applyExternalCountsPayload(cached, _externalCounts);
    return _externalCountsLoadedOnce;
}

function getExternalCounts() {
    return Object.assign({}, _externalCounts);
}

async function loadExternalCounts(options) {
    options = options || {};
    const force = !!options.force;
    const allowCachedFallback = options.allowCachedFallback !== false;

    if (!_externalCountsLoadedOnce && allowCachedFallback) {
        _hydrateExternalCountsFromCache();
    }

    const hasUsableCounts = Number(_externalCounts.guest_projects_count || 0) > 0 || Number(_externalCounts.leads_count || 0) > 0;
    const isFresh = (Date.now() - Number(_externalCounts.updated_at || 0)) < EXTERNAL_COUNTS_CACHE_TTL_MS;
    if (!force && hasUsableCounts && isFresh) {
        return getExternalCounts();
    }

    if (_externalCountsInFlight) {
        return _externalCountsInFlight;
    }

    const requestPromise = (async function() {
        try {
            const response = await fetchWithRetry(`${API_BASE}/external-counts`);
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }
            const data = await response.json();
            if (!data || data.status !== 'success') {
                throw new Error('Invalid external counts response');
            }
            _applyExternalCountsPayload(data, _externalCounts);
        } catch (error) {
            console.error('Error loading external counts:', error);
            if (!_externalCountsLoadedOnce && allowCachedFallback) {
                _hydrateExternalCountsFromCache();
            }
        }
        return getExternalCounts();
    })();

    _externalCountsInFlight = requestPromise;
    try {
        return await requestPromise;
    } finally {
        if (_externalCountsInFlight === requestPromise) {
            _externalCountsInFlight = null;
        }
    }
}

function _buildGuestProjectsUrl() {
    const params = new URLSearchParams();
    params.set('lang', normalizeGuestProjectsFilterLang(_guestProjectsFilters.lang));
    params.set('category', String(_guestProjectsFilters.category || 'ALL').toUpperCase());
    params.set('init_data', getTelegramInitDataRaw());
    return `${API_BASE}/guest-apps?${params.toString()}`;
}

function getGuestProjectsPageSize() {
    return GUEST_PROJECTS_PAGE_SIZE;
}

function _syncGuestProjectsCache() {
    setGuestProjectsCache({
        filters: Object.assign({}, _guestProjectsFilters),
        items: Array.isArray(guestProjects) ? guestProjects : [],
        total: Number(_guestProjectsTotalCount || (Array.isArray(guestProjects) ? guestProjects.length : 0)),
        available_langs: getGuestProjectAvailableLangs(),
        ts: Date.now(),
    });
}

async function loadGuestApps(options) {
    options = options || {};
    if (_guestProjectsInFlight) {
        return _guestProjectsInFlight;
    }

    const cached = getGuestProjectsCache();
    const filtersMatch = !!(cached && cached.filters && _guestProjectFiltersMatch(cached.filters, _guestProjectsFilters));
    const isFresh = !!(cached && Number(cached.ts) > Date.now() - 60000);

    if (!options.force && filtersMatch && Array.isArray(cached.items)) {
        guestProjects = cached.items;
        _guestProjectsTotalCount = Number(cached.total != null ? cached.total : guestProjects.length);
        setGuestProjectAvailableLangs(cached.available_langs);
        resetGuestProjectsPagination();
        _guestProjectsLoadedOnce = true;
        _guestProjectsLoadError = false;
        if (window.renderGuestProjectsSection) {
            window.renderGuestProjectsSection(true);
        }
        if (isFresh) {
            return;
        }
    }

    const requestPromise = (async function() {
        try {
            const response = await fetchWithRetry(_buildGuestProjectsUrl());
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            let data = await response.json();
            let filterStillValid = _applyGuestProjectsPayload(data);
            if (!filterStillValid) {
                _guestProjectsFilters.lang = 'ALL';
                const fallbackResponse = await fetchWithRetry(_buildGuestProjectsUrl());
                if (!fallbackResponse.ok) throw new Error(`HTTP ${fallbackResponse.status}`);
                data = await fallbackResponse.json();
                _applyGuestProjectsPayload(data);
            }
            resetGuestProjectsPagination();
            _guestProjectsLoadedOnce = true;
            _guestProjectsLoadError = false;
            _syncGuestProjectsCache();
        } catch (error) {
            console.error('Error loading guest apps:', error);
            _guestProjectsLoadError = true;
            if (!_guestProjectsLoadedOnce) {
                const hasCachedItems = !!(filtersMatch && Array.isArray((cached || {}).items));
                guestProjects = hasCachedItems ? cached.items : [];
                _guestProjectsTotalCount = hasCachedItems ? Number(cached.total != null ? cached.total : guestProjects.length) : 0;
                setGuestProjectAvailableLangs(hasCachedItems ? cached.available_langs : []);
                _guestProjectsLoadedOnce = hasCachedItems;
            }
            if (_guestProjectsExpanded && !guestProjects.length) {
                showToast(getApiErrorMessage(error && error.message, 'networkError'));
            }
        } finally {
            if (window.renderGuestProjectsSection) {
                window.renderGuestProjectsSection(true);
            }
        }
    })();

    _guestProjectsInFlight = requestPromise;
    try {
        await requestPromise;
    } finally {
        if (_guestProjectsInFlight === requestPromise) {
            _guestProjectsInFlight = null;
        }
    }
}

function _scheduleMarketRetry(feedKey, delayMs) {
    if (_marketRetryTimers[feedKey]) return;
    _marketRetryTimers[feedKey] = setTimeout(function() {
        _marketRetryTimers[feedKey] = null;
        if (feedKey === 'mutual') {
            loadMutualFeed().catch(function() {});
        } else {
            loadBountyFeed().catch(function() {});
        }
    }, delayMs || 2500);
}

function resetMarketFeedStates() {
    _marketFeedState.mutual = { confirmedEmpty: false, emptyStreak: 0 };
    _marketFeedState.bounty = { confirmedEmpty: false, emptyStreak: 0 };
}

function _resolveMarketResponse(feedKey, nextCount, hadVisibleData) {
    var state = _marketFeedState[feedKey];
    if (!state) {
        state = { confirmedEmpty: false, emptyStreak: 0 };
        _marketFeedState[feedKey] = state;
    }

    if (nextCount > 0) {
        state.confirmedEmpty = false;
        state.emptyStreak = 0;
        return true;
    }

    state.emptyStreak += 1;
    if (state.emptyStreak < 2) {
        state.confirmedEmpty = false;
        _scheduleMarketRetry(feedKey, hadVisibleData ? 2500 : 1500);
        return false;
    }

    state.confirmedEmpty = true;
    return true;
}

function startMarketPolling() {
    if (_marketPollId) {
        clearInterval(_marketPollId);
    }
    _marketPollId = setInterval(function() {
        if (document.hidden) return;
        loadMutualFeed().catch(function() {});
        loadBountyFeed().catch(function() {});
    }, MARKET_POLL_INTERVAL_MS);
}

function setMarketCache(nextCache) {
    marketCache = nextCache || null;
    try {
        if (marketCache) {
            localStorage.setItem(MARKET_CACHE_KEY, JSON.stringify(marketCache));
        } else {
            localStorage.removeItem(MARKET_CACHE_KEY);
        }
    } catch (e) {}
}

function hasMarketCache() {
    const cached = getMarketCache();
    if (!cached) return false;
    const hasMutual = cached.mutual && (
        (Array.isArray(cached.mutual.seeking) && cached.mutual.seeking.length > 0) ||
        (Array.isArray(cached.mutual.prelaunch) && cached.mutual.prelaunch.length > 0) ||
        (Array.isArray(cached.mutual.returns) && cached.mutual.returns.length > 0)
    );
    const hasBounty = cached.bounty && Array.isArray(cached.bounty.contracts) && cached.bounty.contracts.length > 0;
    return !!(hasMutual || hasBounty);
}

function getOffersCache() {
    try {
        var raw = localStorage.getItem(OFFERS_CACHE_KEY);
        if (!raw) return null;
        var parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : null;
    } catch (e) {
        return null;
    }
}

function setOffersCache(items) {
    try {
        if (Array.isArray(items)) {
            localStorage.setItem(OFFERS_CACHE_KEY, JSON.stringify(items));
        } else {
            localStorage.removeItem(OFFERS_CACHE_KEY);
        }
    } catch (e) {}
}

function _normalizeCachedTests(tests) {
    if (!Array.isArray(tests)) return [];
    var today = getLocalDate();
    return tests.map(function(test) {
        if (!test || typeof test !== 'object') return test;
        var t = Object.assign({}, test);
        var isExternal = !!t.is_external;

        // Recalculate testing_days from start_date for current date
        if (t.start_date) {
            var calculatedDay = (typeof getUserTestingDay === 'function')
                ? getUserTestingDay(t.start_date, Number(t.access_pause_days || 0) > 0 || t.issue_reported_at ? t.testing_days : null)
                : null;
            if (Number.isFinite(calculatedDay) && calculatedDay > 0) {
                t.testing_days = calculatedDay;
            }
        }

        // Recalculate status for current date (if checked in yesterday, today it needs testing)
        if (t.last_check_date === today || t.confirmed_checkin_view_date === today) {
            t.status = 'done';
        } else if (t.last_check_date && t.last_check_date < today) {
            t.status = (Number(t.checkins_count || 0) <= 0) ? 'new' : 'daily';
        } else if (!t.last_check_date) {
            t.status = 'new';
        }

        var isTestedToday = t.status === 'done';
        var testingDays = Number(t.testing_days || 0);
        var skipsCount = (typeof countGrantSkips === 'function') ? countGrantSkips(t) : Number(t.skips_count || 0);
        var canEverClaim = !isExternal && !t.live_bridge && !t.grant_claimed && skipsCount <= 3 && t.progress_id;
        var progressStatus = String(t.progress_status || 'active').toLowerCase();
        var appStatus = String(t.app_status || 'active').toLowerCase();
        var isPendingCompletion = !isExternal && appStatus === 'pending_completion';
        var isArchivedOrCompleted = !isExternal && ((appStatus !== 'active' && !isPendingCompletion) || progressStatus !== 'active');

        var hasCompletedFull14Days = (testingDays >= 15) || (testingDays === 14 && isTestedToday);
        t.isGrantAvailableTomorrow = !!(canEverClaim && !isPendingCompletion && testingDays === 14 && isTestedToday);
        t.isReadyToClaim = !!(canEverClaim && testingDays >= 15);
        t.isEarlyFinish = !!(!t.live_bridge && (isArchivedOrCompleted) && !t.grant_claimed && !hasCompletedFull14Days && (typeof qualifiesEarlyFinishGrant === 'function' ? qualifiesEarlyFinishGrant(t, testingDays, skipsCount) : Number(t.checkins_count || 0) >= 3 && skipsCount <= 3));
        t.is_pending_completion = isPendingCompletion;
        t.external_control_day_due = !!(isExternal && typeof isMandatoryScreenshotDay === 'function' && isMandatoryScreenshotDay(testingDays));

        if (typeof window.recomputeLocalTestState === 'function') {
            try { window.recomputeLocalTestState(t); } catch (e) {}
        }
        return t;
    });
}

function getTestsCache() {
    if (myTestsCache) return myTestsCache;
    try {
        var raw = localStorage.getItem(TESTS_CACHE_KEY);
        if (!raw) return null;
        var parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.tests)) {
            parsed.tests = _normalizeCachedTests(parsed.tests);
        }
        myTestsCache = parsed;
        return myTestsCache;
    } catch (e) {
        myTestsCache = null;
        return null;
    }
}

function setTestsCache(nextCache) {
    myTestsCache = nextCache || null;
    try {
        if (myTestsCache) {
            localStorage.setItem(TESTS_CACHE_KEY, JSON.stringify(myTestsCache));
        } else {
            localStorage.removeItem(TESTS_CACHE_KEY);
        }
    } catch (e) {}
}

function persistTestsCacheSnapshot() {
    setTestsCache({ tests: myTests, incoming_offers: incomingOffers, ts: Date.now() });
}

function hasTestsCache() {
    var cached = getTestsCache();
    return !!(cached && Array.isArray(cached.tests));
}

function getProjectsCache() {
    if (myProjectsCache) return myProjectsCache;
    try {
        var raw = localStorage.getItem(PROJECTS_CACHE_KEY);
        if (!raw) return null;
        myProjectsCache = JSON.parse(raw);
        return myProjectsCache;
    } catch (e) {
        myProjectsCache = null;
        return null;
    }
}

function persistProjectsCacheSnapshot() {
    if (typeof myProjects !== 'undefined' && Array.isArray(myProjects)) {
        setProjectsCache({
            projects: myProjects,
            visibilityStats: (typeof visibilityStats !== 'undefined') ? visibilityStats : {},
            is_community_member: window.isCommunityMember,
            ts: Date.now(),
        });
    }
}
window.persistProjectsCacheSnapshot = persistProjectsCacheSnapshot;

function setProjectsCache(nextCache) {
    myProjectsCache = nextCache || null;
    if (!myProjectsCache) {
        try {
            localStorage.removeItem(PROJECTS_CACHE_KEY);
        } catch (_) {}
        return;
    }
    try {
        localStorage.setItem(PROJECTS_CACHE_KEY, JSON.stringify(myProjectsCache));
    } catch (e) {
        console.warn('Failed to set projects cache, attempting storage cleanup:', e);
        try {
            localStorage.removeItem(MARKET_CACHE_KEY);
            localStorage.removeItem('market_cache_v1');
            localStorage.removeItem('incoming_offers_cache_v1');
            localStorage.removeItem('guest_projects_cache_v2');
            localStorage.removeItem('external_counts_cache_v2');
            localStorage.setItem(PROJECTS_CACHE_KEY, JSON.stringify(myProjectsCache));
            return;
        } catch (retryError) {
            console.warn('Retry setProjectsCache after cleanup failed:', retryError);
        }
        try {
            var compact = {
                projects: (myProjectsCache.projects || []).map(function (p) {
                    return Object.assign({}, p, {
                        instructions: (p.instructions || '').slice(0, 300),
                    });
                }),
                visibilityStats: myProjectsCache.visibilityStats,
                is_community_member: myProjectsCache.is_community_member,
                ts: myProjectsCache.ts || Date.now(),
            };
            localStorage.setItem(PROJECTS_CACHE_KEY, JSON.stringify(compact));
        } catch (finalError) {
            console.error('Final fallback setProjectsCache failed:', finalError);
        }
    }
}

function hasProjectsCache() {
    var cached = getProjectsCache();
    return !!(cached && Array.isArray(cached.projects));
}

function getReliabilitySummaryCache() {
    if (reliabilitySummaryCache) return reliabilitySummaryCache;
    try {
        var raw = localStorage.getItem(RELIABILITY_SUMMARY_CACHE_KEY);
        if (!raw) return null;
        reliabilitySummaryCache = JSON.parse(raw);
        return reliabilitySummaryCache;
    } catch (e) {
        reliabilitySummaryCache = null;
        return null;
    }
}

function setReliabilitySummaryCache(nextCache) {
    reliabilitySummaryCache = nextCache || null;
    try {
        if (reliabilitySummaryCache) {
            localStorage.setItem(RELIABILITY_SUMMARY_CACHE_KEY, JSON.stringify(reliabilitySummaryCache));
        } else {
            localStorage.removeItem(RELIABILITY_SUMMARY_CACHE_KEY);
        }
    } catch (e) {}
}

function getReliabilityBreakdownCache() {
    if (reliabilityBreakdownCache) return reliabilityBreakdownCache;
    try {
        var raw = localStorage.getItem(RELIABILITY_BREAKDOWN_CACHE_KEY);
        if (!raw) return null;
        reliabilityBreakdownCache = JSON.parse(raw);
        return reliabilityBreakdownCache;
    } catch (e) {
        reliabilityBreakdownCache = null;
        return null;
    }
}

function setReliabilityBreakdownCache(nextCache) {
    reliabilityBreakdownCache = nextCache || null;
    try {
        if (reliabilityBreakdownCache) {
            localStorage.setItem(RELIABILITY_BREAKDOWN_CACHE_KEY, JSON.stringify(reliabilityBreakdownCache));
        } else {
            localStorage.removeItem(RELIABILITY_BREAKDOWN_CACHE_KEY);
        }
    } catch (e) {}
}

function getReliabilityState() {
    return {
        summary: reliabilitySummary,
        breakdown: reliabilityBreakdown,
        summaryLoading: !!_reliabilitySummaryInFlight,
        breakdownLoading: !!_reliabilityBreakdownInFlight,
        summaryLoadedOnce: _reliabilitySummaryLoadedOnce,
        breakdownLoadedOnce: _reliabilityBreakdownLoadedOnce,
        summaryError: _reliabilitySummaryLoadError,
        breakdownError: _reliabilityBreakdownLoadError,
    };
}

async function loadReliabilitySummary(isBackground) {
    if (_reliabilitySummaryInFlight) {
        return _reliabilitySummaryInFlight;
    }

    if (!_reliabilitySummaryLoadedOnce) {
        var cached = getReliabilitySummaryCache();
        if (cached && cached.data) {
            reliabilitySummary = cached.data;
            _reliabilitySummaryLoadedOnce = true;
            _reliabilitySummaryLoadError = false;
            rerenderReliabilityUi();
        }
    }

    if (isBackground && _reliabilitySummaryLoadedOnce && (Date.now() - (_lastFetchTimes.reliabilitySummary || 0)) < RELIABILITY_FETCH_THROTTLE_MS) {
        return;
    }

    var requestPromise = (async function() {
        var shouldMarkBackgroundSync = !!isBackground || _reliabilitySummaryLoadedOnce || !!getReliabilitySummaryCache();
        if (shouldMarkBackgroundSync) beginBackgroundSync('tests');
        _apiStart();
        try {
            var response = await fetchWithRetry(API_BASE + '/tester/' + userId + '/reliability/summary', { timeoutMs: 12000 }, 1);
            if (!response.ok) throw new Error('HTTP ' + response.status);
            var payload = await response.json();
            if (payload && payload.status === 'error') throw payload;
            reliabilitySummary = payload || null;
            window.reliabilitySummary = reliabilitySummary;
            setReliabilitySummaryCache({ data: reliabilitySummary, ts: Date.now() });
            _reliabilitySummaryLoadedOnce = true;
            _reliabilitySummaryLoadError = false;
            _lastFetchTimes.reliabilitySummary = Date.now();
            rerenderReliabilityUi();
        } catch (error) {
            console.error('Reliability summary load error:', error);
            if (!reliabilitySummary) {
                var summaryCache = getReliabilitySummaryCache();
                reliabilitySummary = summaryCache && summaryCache.data ? summaryCache.data : null;
                window.reliabilitySummary = reliabilitySummary;
            }
            _reliabilitySummaryLoadedOnce = true;
            _reliabilitySummaryLoadError = true;
            rerenderReliabilityUi();
        } finally {
            _apiEnd();
            if (shouldMarkBackgroundSync) endBackgroundSync('tests');
        }
    })();

    _reliabilitySummaryInFlight = requestPromise;
    rerenderReliabilityUi();

    try {
        await requestPromise;
    } finally {
        if (_reliabilitySummaryInFlight === requestPromise) {
            _reliabilitySummaryInFlight = null;
        }
        rerenderReliabilityUi();
    }
}

async function loadReliabilityBreakdown(isBackground) {
    if (_reliabilityBreakdownInFlight) {
        return _reliabilityBreakdownInFlight;
    }

    if (!_reliabilityBreakdownLoadedOnce) {
        var cached = getReliabilityBreakdownCache();
        if (cached && cached.data) {
            reliabilityBreakdown = cached.data;
            _reliabilityBreakdownLoadedOnce = true;
            _reliabilityBreakdownLoadError = false;
            rerenderReliabilityUi();
        }
    }

    if (isBackground && _reliabilityBreakdownLoadedOnce && (Date.now() - (_lastFetchTimes.reliabilityBreakdown || 0)) < RELIABILITY_FETCH_THROTTLE_MS) {
        return;
    }

    var requestPromise = (async function() {
        var shouldMarkBackgroundSync = !!isBackground || _reliabilityBreakdownLoadedOnce || !!getReliabilityBreakdownCache();
        if (shouldMarkBackgroundSync) beginBackgroundSync('tests');
        _apiStart();
        try {
            var response = await fetchWithRetry(API_BASE + '/tester/' + userId + '/reliability/breakdown', { timeoutMs: 12000 }, 1);
            if (!response.ok) throw new Error('HTTP ' + response.status);
            var payload = await response.json();
            if (payload && payload.status === 'error') throw payload;
            reliabilityBreakdown = payload || null;
            window.reliabilityBreakdown = reliabilityBreakdown;
            setReliabilityBreakdownCache({ data: reliabilityBreakdown, ts: Date.now() });
            _reliabilityBreakdownLoadedOnce = true;
            _reliabilityBreakdownLoadError = false;
            _lastFetchTimes.reliabilityBreakdown = Date.now();
            rerenderReliabilityUi();
        } catch (error) {
            console.error('Reliability breakdown load error:', error);
            if (!reliabilityBreakdown) {
                var breakdownCache = getReliabilityBreakdownCache();
                reliabilityBreakdown = breakdownCache && breakdownCache.data ? breakdownCache.data : null;
                window.reliabilityBreakdown = reliabilityBreakdown;
            }
            _reliabilityBreakdownLoadedOnce = true;
            _reliabilityBreakdownLoadError = true;
            rerenderReliabilityUi();
        } finally {
            _apiEnd();
            if (shouldMarkBackgroundSync) endBackgroundSync('tests');
        }
    })();

    _reliabilityBreakdownInFlight = requestPromise;
    rerenderReliabilityUi();

    try {
        await requestPromise;
    } finally {
        if (_reliabilityBreakdownInFlight === requestPromise) {
            _reliabilityBreakdownInFlight = null;
        }
        rerenderReliabilityUi();
    }
}

async function loadIncomingOffers(options) {
    var opts = options || {};
    var background = !!opts.background;

    if (_offersInFlight) {
        return _offersInFlight;
    }

    var cached = getOffersCache();
    if (!_offersLoadedOnce && Array.isArray(cached)) {
        incomingOffers = cached;
        _offersLoadedOnce = true;
        _offersLoadError = false;
        renderIncomingOffers();
    }

    if (background && _offersLoadedOnce && (Date.now() - (_lastFetchTimes.offers || 0)) < OFFERS_FETCH_THROTTLE_MS) {
        return;
    }

    var shouldMarkBackgroundSync = background || _offersLoadedOnce || Array.isArray(cached);
    var shouldRenderOffersAfterRequest = !_offersLoadedOnce;

    var requestPromise = (async function() {
        if (shouldMarkBackgroundSync) {
            beginBackgroundSync('tests');
        }
        _apiStart();
        try {
            var response = await fetchWithRetry(`${API_BASE}/offers/incoming/${userId}?init_data=${encodeURIComponent(getTelegramInitDataRaw())}`);
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            var data = await response.json();
            var nextIncomingOffers = data.offers || [];
            if (JSON.stringify(incomingOffers) !== JSON.stringify(nextIncomingOffers)) {
                shouldRenderOffersAfterRequest = true;
            }
            incomingOffers = nextIncomingOffers;
            setOffersCache(incomingOffers);
            _offersLoadedOnce = true;
            _offersLoadError = false;
            _lastFetchTimes.offers = Date.now();

            // Contract applications ride along with mutual offers (same proven GET path).
            if (Array.isArray(data.bounty_applications) && typeof applyIncomingBountyApplications === 'function') {
                applyIncomingBountyApplications(data.bounty_applications);
            } else if (typeof syncIncomingApplicationsSection === 'function') {
                syncIncomingApplicationsSection();
            }
        } catch (error) {
            console.error('Error loading incoming offers:', error);
            if (!Array.isArray(incomingOffers) || incomingOffers.length === 0) {
                var fallbackOffers = Array.isArray(cached) ? cached : [];
                if (JSON.stringify(incomingOffers || []) !== JSON.stringify(fallbackOffers)) {
                    shouldRenderOffersAfterRequest = true;
                }
                incomingOffers = fallbackOffers;
            }
            _offersLoadedOnce = true;
            _offersLoadError = true;
            if (!background && (!incomingOffers || incomingOffers.length === 0)) {
                _showNonCriticalLoaderToast(getApiErrorMessage(error && error.message, 'networkError'), 'incoming_offers');
            }
        } finally {
            _apiEnd();
            if (shouldMarkBackgroundSync) {
                endBackgroundSync('tests');
            }
        }
    })();

    _offersInFlight = requestPromise;
    if (!_offersLoadedOnce) renderIncomingOffers();

    try {
        await requestPromise;
    } finally {
        if (_offersInFlight === requestPromise) {
            _offersInFlight = null;
        }
        if (shouldRenderOffersAfterRequest) renderIncomingOffers();
    }
}

function startOffersPolling() {
    if (_offersPollId) {
        clearInterval(_offersPollId);
    }
    _offersPollId = setInterval(function() {
        if (!document.hidden && isTabCurrentlyActive('tests')) {
            loadIncomingOffers({ background: true }).catch(function() {});
        }
    }, 30000);
}

var _blockedOfferProjectsFetchedAt = {};

async function fetchBlockedOfferProjects(targetOwnerId, forceRefresh) {
    var ownerKey = String(targetOwnerId || '');
    if (!ownerKey) return {};
    if (!forceRefresh && _blockedOfferProjectsByOwner[ownerKey]
        && Date.now() - Number(_blockedOfferProjectsFetchedAt[ownerKey] || 0) < 30000) {
        return _blockedOfferProjectsByOwner[ownerKey];
    }
    try {
        var response = await fetchWithRetry(`${API_BASE}/offers/blocked-projects/${userId}/${targetOwnerId}`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        var data = await response.json();
        var map = {};
        (data.blocked_projects || []).forEach(function(item) {
            if (!item || typeof item.proposer_app_id === 'undefined' || item.proposer_app_id === null) return;
            map[String(item.proposer_app_id)] = item;
        });
        _blockedOfferProjectsByOwner[ownerKey] = map;
        _blockedOfferProjectsFetchedAt[ownerKey] = Date.now();
        return map;
    } catch (error) {
        console.error('Error loading blocked offer projects:', error);
        return {};
    }
}

async function fetchWithRetry(url, options, maxRetries) {
    var retries = (typeof maxRetries === 'number') ? maxRetries : 2;
    var retryableStatuses = [408, 425, 429, 500, 502, 503, 504, 520, 522, 524];
    var timeoutMs = options && typeof options.timeoutMs === 'number' ? options.timeoutMs : 25000;
    var baseOptions = Object.assign({}, options || {});
    delete baseOptions.timeoutMs;
    var lastError;
    for (var attempt = 0; attempt <= retries; attempt++) {
        var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        var timeoutId = null;
        try {
            var requestOptions = Object.assign({}, baseOptions);
            if (controller) {
                requestOptions.signal = controller.signal;
                timeoutId = setTimeout(function() {
                    controller.abort();
                }, timeoutMs);
            }

            var response = await fetch(url, requestOptions);
            if (timeoutId) {
                clearTimeout(timeoutId);
            }

            if (retryableStatuses.indexOf(response.status) !== -1) {
                lastError = new Error('HTTP ' + response.status);
                if (attempt < retries) {
                    await new Promise(function(res) { setTimeout(res, 1000 * (attempt + 1)); });
                    continue;
                }
                throw lastError;
            }
            return response;
        } catch (err) {
            if (timeoutId) {
                clearTimeout(timeoutId);
            }
            lastError = err;
            if (err && err.name === 'AbortError') {
                lastError = new Error('Request timeout');
            }
            if (attempt < retries) {
                await new Promise(function(res) { setTimeout(res, 1000 * (attempt + 1)); });
            }
        }
    }
    throw lastError;
}

function loadAllData() {
    // Reset throttles so all data reloads fresh
    _lastFetchTimes.tests = 0;
    _lastFetchTimes.projects = 0;
    _lastFetchTimes.mutual = 0;
    _lastFetchTimes.bounty = 0;
    _lastFetchTimes.offers = 0;
    _lastFetchTimes.bountyApps = 0;
    _lastFetchTimes.archived = 0;
    _lastFetchTimes.reliabilitySummary = 0;
    _lastFetchTimes.reliabilityBreakdown = 0;
    loadTasks().catch(function() {});
    loadReliabilitySummary().catch(function() {});
    loadReliabilityBreakdown().catch(function() {});
    loadIncomingOffers().catch(function() {});
    if (typeof loadBountyApplications === 'function') {
        loadBountyApplications().catch(function() {});
    }
    loadProjects().catch(function() {});
    loadArchivedProjects({ silent: true }).catch(function() {});
    loadMutualFeed().catch(function() {});
    loadBountyFeed().catch(function() {});
}

function _apiStart() {
    _activeRequests++;
    const dot = document.getElementById('loading-dot');
    if (dot) dot.classList.remove('hidden');
}

function _apiEnd() {
    _activeRequests = Math.max(0, _activeRequests - 1);
    if (_activeRequests === 0) {
        const dot = document.getElementById('loading-dot');
        if (dot) dot.classList.add('hidden');
    }
}

function getOfferApiError(message) {
    const code = typeof message === 'string'
        ? message
        : message && typeof message === 'object'
            ? (message.code || message.message)
            : null;
    if (!code) return t.offerActionError;
    if (['offer_forbidden', 'offer_not_pending', 'offer_not_found', 'offer_expired'].includes(code)) {
        return t.offerForbidden;
    }
    if (code === 'offer_already_connected') {
        return t.offerAlreadyConnected;
    }
    return getApiErrorMessage(message, 'offerActionError');
}

function getApiErrorMessage(payload, fallbackKey = 'genericError') {
    if (window.resolveApiMessage) {
        return window.resolveApiMessage(payload, fallbackKey, lang);
    }

    const isNotFoundLike = function(value) {
        const text = String(value || '').trim().toLowerCase();
        return text === 'not found' || text === '404' || text === 'http 404';
    };

    if (payload && typeof payload === 'object') {
        const objectMessage = payload.message || payload.detail;
        if (typeof objectMessage === 'string' && objectMessage.trim() !== '') {
            if (isNotFoundLike(objectMessage)) {
                return t.networkError || t.genericError;
            }
            return objectMessage;
        }
        return t[fallbackKey] || t.genericError;
    }
    if (typeof payload === 'string' && payload.trim() !== '') {
        const normalized = payload.trim().toLowerCase();
        if (isNotFoundLike(payload) || normalized === 'failed to fetch' || normalized === 'networkerror' || normalized === 'load failed') {
            return t.networkError || t.genericError;
        }
        return payload;
    }
    return t[fallbackKey] || t.genericError;
}

function _applyTemplateDetails(message, details) {
    var text = String(message || '');
    var safeDetails = details && typeof details === 'object' ? details : {};
    Object.keys(safeDetails).forEach(function(key) {
        var value = safeDetails[key];
        if (value === null || typeof value === 'undefined') {
            value = '';
        }
        text = text.replace(new RegExp('\\{' + key + '\\}', 'g'), String(value));
    });
    return text;
}

function getBackendErrorCode(payload) {
    if (!payload || typeof payload !== 'object') return '';
    return String(payload.code || payload.error_code || payload.message || '').trim();
}

async function readApiErrorPayload(response) {
    if (!response) return null;
    try {
        return await response.clone().json();
    } catch (_) {
        return null;
    }
}

async function buildHttpStatusError(response, fallbackKey) {
    if (response && response.status === 401) {
        return new Error(window.t ? window.t('sessionExpiredToast') : 'Сессия Telegram устарела. Пожалуйста, перезапустите Mini App.');
    }
    var payload = await readApiErrorPayload(response);
    var code = getBackendErrorCode(payload);
    if (code === 'invalid_init_data') {
        return new Error(window.t ? window.t('sessionExpiredToast') : 'Сессия Telegram устарела. Пожалуйста, перезапустите Mini App.');
    }
    if (code === 'username_required') {
        return new Error(window.t ? window.t('noUsernameTitle') : 'username_required');
    }
    if (payload && (payload.detail || payload.message)) {
        var detailStr = String(payload.detail || payload.message).trim();
        if (detailStr === 'invalid_init_data' || /^(http\s*)?401(\s*unauthorized)?$/i.test(detailStr)) {
            return new Error(window.t ? window.t('sessionExpiredToast') : 'Сессия Telegram устарела. Пожалуйста, перезапустите Mini App.');
        }
        return new Error(detailStr);
    }
    return new Error('HTTP ' + (response && response.status ? response.status : 'error'));
}

function handleApiError(code, details = {}, options = {}) {
    var keyMap = {
        ALREADY_OWNED: 'ALREADY_OWNED',
        ALREADY_ACTIVE: 'ALREADY_ACTIVE',
        NEEDS_RESTART: 'NEEDS_RESTART',
        APP_BLOCKED: 'appRemovedFromPublication',
        insufficient_bust_balance: 'err_insufficient_bust_balance',
        transaction_failed: 'err_transaction_failed',
        invalid_init_data: 'guestClaimAuthErrorToast',
        invalid_play_link: 'invalidPlayLink',
        grant_not_ready: 'err_grant_not_ready',
        grant_too_many_skips: 'err_grant_too_many_skips',
        grant_already_claimed: 'err_grant_already_claimed',
        open_required: 'err_open_required',
        open_invalid: 'err_open_invalid',
        open_mismatch: 'err_open_mismatch',
        open_expired: 'err_open_expired',
        open_not_ready: 'err_open_not_ready',
        screenshot_upload_required: 'err_screenshot_upload_required',
        day_boundary_moved: 'err_day_boundary_moved',
        app_not_archived: 'err_app_not_archived_early_finish',
        invalid_start_date: 'err_grant_unavailable',
        invalid_google_group_url: 'invalid_google_group_url',
        google_sync_invalid: 'google_sync_invalid',
        google_sync_rollback_too_large: 'google_sync_rollback_too_large',
        manual_external_owner_missing: 'manualExternalInvalidOwnerUsername',
        user_already_registered: 'manualExternalOwnerAlreadyRegisteredAlert',
        testing_not_found: 'testing_not_found',
        database_error: 'database_error',
        project_pending_completion: 'projectPendingCompletionAlert',
        external_source_project_invalid: 'external_source_project_invalid',
        guest_app_not_found: 'guest_app_not_found',
        guest_claim_wrong_owner: 'guest_claim_wrong_owner',
        guest_app_forbidden: 'guest_app_forbidden',
        feedback_not_found: 'feedback_not_found',
        feedback_forbidden: 'feedback_forbidden',
        feedback_already_processed: 'feedback_already_processed',
        feedback_media_missing: 'feedback_media_missing',
        no_reward_selected: 'no_reward_selected',
        invalid_feedback_karma_amount: 'invalid_feedback_karma_amount',
        invalid_feedback_bust_amount: 'invalid_feedback_bust_amount',
        app_archived: 'err_app_archived',
        archive_failed: 'err_archive_failed',
        app_not_found: 'app_not_found',
        already_published: 'already_published',
        not_owner: 'not_owner',
        publish_to_market_failed: 'publish_to_market_failed',
        overtime_reward_unavailable: 'err_overtime_reward_unavailable',
        offer_already_pending: 'err_offer_already_pending',
        offer_target_owner_mismatch: 'err_offer_target_owner_mismatch',
        offer_proposer_owner_mismatch: 'err_offer_proposer_owner_mismatch',
        offer_not_found: 'err_offer_not_found',
        offer_forbidden: 'err_offer_forbidden',
        offer_not_pending: 'err_offer_not_pending',
        offer_expired: 'err_offer_expired',
        app_not_accepting_new_testers: 'app_not_accepting_new_testers',
        offer_app_not_found: 'err_offer_app_not_found',
        offer_inactive_app: 'err_offer_inactive_app',
        offer_owner_mismatch: 'err_offer_owner_mismatch',
        offer_proposer_app_locked_owner: 'err_offer_proposer_app_locked_owner',
        offer_no_available_apps: 'err_offer_no_available_apps',
        mutual_contract_active_conflict: 'err_mutual_contract_active_conflict',
        mutual_target_already_linked: 'err_mutual_target_already_linked',
        bridge_requires_mutual_offer: 'err_bridge_requires_mutual_offer',
        offer_accept_failed: 'err_offer_accept_failed',
        offer_create_failed: 'err_offer_create_failed',
        bounty_application_already_pending: 'err_bounty_application_already_pending',
        bounty_application_not_found: 'err_bounty_application_not_found',
        bounty_application_forbidden: 'err_bounty_application_forbidden',
        bounty_application_not_pending: 'err_bounty_application_not_pending',
        bounty_application_expired: 'err_bounty_application_expired',
        bounty_application_create_failed: 'err_bounty_application_create_failed',
        bounty_application_accept_failed: 'err_bounty_application_accept_failed',
        bounty_application_failed: 'err_bounty_application_failed',
        bounty_mutual_active_conflict: 'err_bounty_mutual_active_conflict',
        already_testing: 'err_already_testing',
        bounty_applications_unavailable: 'err_bounty_applications_unavailable',
        bounty_applications_load_failed: 'err_bounty_applications_load_failed',
        user_not_found: 'err_user_not_found',
        transfer_self_forbidden: 'err_transfer_self_forbidden',
        transfer_generate_failed: 'err_transfer_generate_failed',
        transfer_failed: 'err_transfer_failed',
        transfer_not_found: 'err_transfer_not_found',
        transfer_expired: 'err_transfer_expired',
        transfer_already_used: 'err_transfer_already_used',
        transfer_wrong_recipient: 'err_transfer_wrong_recipient',
        transfer_sender_not_owner: 'err_transfer_sender_not_owner',
        transfer_app_unavailable: 'err_transfer_app_unavailable',
        bot_is_blocked: 'err_bot_is_blocked',
        mass_invite_project_unavailable: 'massInviteUnavailable',
        mass_invite_project_in_buffer: 'massInviteSafetyBufferAlert',
        mass_invite_in_progress: 'massInviteInProgress',
        mass_invite_cooldown_active: 'massInviteCooldownActiveError',
        mass_invite_cooldown_not_active: 'massInviteCooldownNotActive',
        invalid_email_commas: 'invalidEmailCommas',
        invalid_email_spaces: 'invalidEmailSpaces',
        invalid_email_format: 'invalidEmail',
        owner_has_access_issue: 'ownerAccessIssueBlockToast',
        target_owner_has_access_issue: 'targetOwnerAccessIssueBlockToast',
        email_required: 'reportIssueEmailRequired',
        access_checklist_required: 'reportIssueChecklistIncomplete',
        access_wait_active: 'reportIssueWaitActive',
        issue_screenshot_required: 'reportIssueScreenshotRequired',
        auto_accept_reliability_required: 'auto_accept_reliability_required',
        tester_profile_required: 'err_tester_profile_required',
        android_version_too_low: 'err_android_version_too_low',
        mutual_limit_reached: 'err_mutual_limit_reached',
        user_interaction_blocked: 'user_interaction_blocked',
        cannot_block_self: 'cannot_block_self',
    };

    var normalizedCode = String(code || '').trim();
    var message = '';
    details = (details && typeof details === 'object') ? Object.assign({}, details) : {};
    if (!details.bot_username) {
        details.bot_username = String((window.App && window.App.botUsername) || window.__BOT_USERNAME__ || (typeof BOT_USERNAME !== 'undefined' ? BOT_USERNAME : '') || 'Android12TestersBot').replace(/^@+/, '');
    }

    if (normalizedCode === 'network_error') {
        message = window.t('networkError', {}, lang);
    } else {
        var i18nKey = keyMap[normalizedCode] || 'err_default_api';
        if (normalizedCode === 'mutual_limit_reached' && details.app_name && Number(details.owner_id) > 0) {
            i18nKey = Number(details.owner_id) === Number(userId) ? 'err_mutual_limit_own' : 'err_mutual_limit_target';
        }
        message = window.t(i18nKey, {}, lang);
        message = _applyTemplateDetails(message, details);
    }

    if (!message || message.trim() === '') {
        message = getApiErrorMessage({ code: normalizedCode, details: details }, 'networkError');
    }

    if (options && options.silent) return message;
    if (window.showToast) {
        window.showToast(message);
    } else if (typeof showToast === 'function') {
        showToast(message);
    } else if (tg.showAlert) {
        tg.showAlert(message);
    } else {
        alert(message);
    }
    return message;
}

function _emptyTestRewardsSummary() {
    return {
        checkin_karma: 0,
        review_platform_karma: 0,
        owner_karma_good: 0,
        owner_karma_bug: 0,
        owner_karma_overtime: 0,
        owner_karma_total: 0,
        feedback_karma: 0,
        feedback_bust: 0,
        review_owner_boost_bust: 0,
        review_owner_boost_karma: 0,
        review_owner_boost_count: 0,
        review_marked: false,
        review_rejected: false,
        total_karma: 0,
        total_bust: 0,
    };
}

function _findFeedItemForOptimisticJoin(appId) {
    var normalizedId = Number(appId || 0);
    if (normalizedId <= 0) return null;
    var pools = [mutualSeeking, mutualPrelaunch, bountyContracts];
    for (var i = 0; i < pools.length; i++) {
        var pool = pools[i];
        if (!Array.isArray(pool)) continue;
        var found = pool.find(function(item) {
            return Number(item && item.app_id) === normalizedId;
        });
        if (found) return found;
    }
    if (typeof window.getMarketCandidateByAppId === 'function') {
        return window.getMarketCandidateByAppId(normalizedId);
    }
    return null;
}

function _buildOptimisticMyTestFromFeedItem(feedItem, options) {
    options = options || {};
    var appId = Number((feedItem && (feedItem.app_id || feedItem.id)) || options.appId || 0);
    if (appId <= 0) return null;
    var name = (feedItem && (feedItem.name || feedItem.title || feedItem.app_name)) || '';
    var pkg = (feedItem && (feedItem.package_name || feedItem.package || feedItem.external_package_name)) || '';
    if (!name && !pkg) return null;
    var today = getLocalDate();
    var isBounty = !!options.isBounty;
    var joinType = String(options.join_type || (isBounty ? 'bounty' : 'mutual')).toLowerCase();
    return {
        reviewRejected: false,
        id: appId,
        real_app_id: appId,
        progress_id: null,
        name: (feedItem && feedItem.name) || '',
        package: (feedItem && feedItem.package_name) || '',
        icon_url: (feedItem && feedItem.icon_url) || '',
        google_group_url: (feedItem && feedItem.google_group_url) || '',
        instructions: (feedItem && feedItem.instructions) || '',
        status: 'new',
        start_date: today,
        owner_id: Number((feedItem && feedItem.owner_id) || 0),
        owner_username: (feedItem && feedItem.owner_username) || '',
        owner_full_name: (feedItem && feedItem.owner_full_name) || '',
        owner_karma: Number((feedItem && feedItem.owner_karma) || 0),
        active_testers_count: Number((feedItem && feedItem.mutual_testers_count) || (feedItem && feedItem.bounty_testers_count) || 0),
        days_since_publish: (feedItem && feedItem.days_since_publish) || null,
        created_at: (feedItem && feedItem.created_at) || null,
        google_sync_day: Number((feedItem && feedItem.google_sync_day) || 0),
        sync_message: (feedItem && feedItem.sync_message) || '',
        sync_notification_sent: false,
        last_owner_activity: (feedItem && feedItem.last_owner_activity) || null,
        checkins_count: 0,
        skips_count: 0,
        last_sync_date: (feedItem && feedItem.last_sync_date) || null,
        testing_days: 1,
        grant_claimed: false,
        progress_status: 'active',
        app_status: 'active',
        is_pending_completion: false,
        join_type: joinType,
        target_lang: (feedItem && feedItem.target_lang) || 'ALL',
        daily_timeline: '',
        archive_reason: null,
        bounty_per_tester: Number((feedItem && feedItem.bounty_per_tester) || 0),
        last_check_date: null,
        issue_reported_at: null,
        issue_reason: '',
        issue_fixed_at: null,
        reciprocal_app_id: null,
        reciprocal_app_name: '',
        reciprocal_app_status: '',
        reciprocal_app_package_name: '',
        reciprocal_app_play_store_url: '',
        run_iteration: 1,
        play_store_url: '',
        has_clicked_store: false,
        request_reviews: true,
        play_feedback_submitted: false,
        rewards_summary: _emptyTestRewardsSummary(),
        play_feedback_submitted_pending: false,
        owner_language: null,
        owner_country: '',
        isTestedToday: false,
        isGrantAvailableTomorrow: false,
        isReadyToClaim: false,
        isEarlyFinish: false,
        is_external: false,
        external_source: '',
        external_package_name: '',
        external_owner_telegram_id: 0,
        external_category: 'APP',
        external_guest_app_id: '',
        external_source_app_id: null,
        added_by_tester_id: 0,
        external_last_completed_control_day: 0,
        external_days_since_last_completed: null,
        external_control_day_due: false,
        mode: isBounty ? 'bounty' : ((feedItem && feedItem.mode) || 'mutual'),
        test_mode: (feedItem && feedItem.test_mode) || 'google_group',
    };
}

function applyOptimisticMyTestJoin(appId, options) {
    var normalizedId = Number(appId || 0);
    if (normalizedId <= 0) return;
    var feedItem = _findFeedItemForOptimisticJoin(normalizedId);
    if (!feedItem) return;
    var optimisticRow = _buildOptimisticMyTestFromFeedItem(feedItem, Object.assign({ appId: normalizedId }, options || {}));
    if (!optimisticRow) return;
    var alreadyExists = (myTests || []).some(function(test) {
        return Number(test && test.id) === normalizedId;
    });
    if (!alreadyExists) {
        myTests = [optimisticRow].concat(Array.isArray(myTests) ? myTests : []);
    }
    _testsLoadedOnce = true;
    markTestsViewDirty();
    _lastFetchTimes.tests = 0;
    persistTestsCacheSnapshot();
    if (typeof renderTests === 'function') {
        renderTests(true);
    }
}

function refreshMyTestsNow() {
    _lastFetchTimes.tests = 0;
    return loadTasks(false);
}

function removeOptimisticMyTest(appId) {
    var normalizedId = Number(appId || 0);
    if (normalizedId <= 0) return;
    myTests = (Array.isArray(myTests) ? myTests : []).filter(function(test) {
        return Number(test && test.id) !== normalizedId;
    });
    markTestsViewDirty();
    persistTestsCacheSnapshot();
    if (typeof renderTests === 'function') {
        renderTests(true);
    }
}

async function loadTasks(isBackground) {
    if (_testsInFlight) {
        return _testsInFlight;
    }

    // SWR: render from cache immediately
    if (!_testsLoadedOnce) {
        var cached = getTestsCache();
        if (cached && Array.isArray(cached.tests)) {
            myTests = cached.tests;
            _testsLoadedOnce = true;
            markTestsViewDirty();
            renderTests();
            if (Array.isArray(cached.incoming_offers)) {
                incomingOffers = cached.incoming_offers;
                _offersLoadedOnce = true;
                renderIncomingOffers();
            }
        }
    }

    // Throttle background refreshes
    if (isBackground && _testsLoadedOnce && (Date.now() - (_lastFetchTimes.tests || 0)) < TESTS_FETCH_THROTTLE_MS) {
        return;
    }

    if (!_testsLoadedOnce) {
        showSkeleton('tests-list');
    }

    var requestPromise = _loadTasksImpl({ backgroundSync: !!isBackground || _testsLoadedOnce || hasTestsCache() });
    _testsInFlight = requestPromise;
    try {
        await requestPromise;
    } finally {
        if (_testsInFlight === requestPromise) {
            _testsInFlight = null;
        }
    }
}

function _testSnapshotId(test) {
    return Number(test && test.id || 0);
}

function _changedTestIds(previousTests, nextTests) {
    var previousById = Object.create(null);
    var nextById = Object.create(null);
    (Array.isArray(previousTests) ? previousTests : []).forEach(function(test) {
        var id = _testSnapshotId(test);
        if (id) previousById[id] = test;
    });
    (Array.isArray(nextTests) ? nextTests : []).forEach(function(test) {
        var id = _testSnapshotId(test);
        if (id) nextById[id] = test;
    });
    var ids = new Set(Object.keys(previousById).concat(Object.keys(nextById)));
    return Array.from(ids).filter(function(id) {
        return JSON.stringify(previousById[id] || null) !== JSON.stringify(nextById[id] || null);
    }).map(Number);
}

function _mapTestsFromApi(data) {
    var today = getLocalDate();
    return (data.to_test_today || []).map(function(app) {
        var isExternal = !!app.is_external;
        var mappedId = isExternal ? (-Math.abs(Number(app.progress_id || 0))) : Number(app.app_id || 0);
        var shouldTreatFastTrackFirstDayAsDone = !!(
            isExternal
            && String(app.external_source || '').trim().toLowerCase() === 'fast_track'
            && String(app.start_date || '') === today
            && !String(app.last_check_date || '').trim()
            && Number(app.testing_days || 0) <= 1
        );
        var status = 'new';
        if (app.last_check_date === today) {
            status = 'done';
        } else if (app.last_check_date && app.last_check_date < today) {
            status = 'daily';
        } else if (app.last_check_date === null) {
            status = 'new';
        }
        if (shouldTreatFastTrackFirstDayAsDone) {
            status = 'done';
        }
        var progressStatus = String(app.progress_status || 'active').toLowerCase();
        var isKickedSoft = !isExternal && progressStatus === 'kicked_by_owner';
        var isUnlinkedSoft = !isExternal && progressStatus === 'canceled_neutral';
        var isSoftTail = isKickedSoft || isUnlinkedSoft;
        var appStatus = String(app.app_status || 'active').toLowerCase();
        var isPendingCompletion = !isExternal && appStatus === 'pending_completion';
        var isArchivedOrCompleted = !isExternal && !isSoftTail && ((appStatus !== 'active' && !isPendingCompletion) || progressStatus !== 'active');
        var existingTest = myTests.find(function(test) { return Number(test.id) === Number(mappedId); });
        var sameParticipation = !!(existingTest
            && Number(existingTest.progress_id || 0) === Number(app.progress_id || 0)
            && Number(existingTest.run_iteration || 1) === Number(app.run_iteration || 1));
        var shouldPreserveLocalDoneToday = !!(
            sameParticipation
            && existingTest.status === 'done'
            && (String(existingTest.last_check_date || '') === today || existingTest.confirmed_checkin_view_date === today)
            && String(app.last_check_date || '') !== today
        );
        if (shouldPreserveLocalDoneToday) {
            status = 'done';
        }
        if (existingTest && existingTest.status === 'opened' && status !== 'done' && !isArchivedOrCompleted && !isPendingCompletion) {
            status = 'opened';
        }
        
        // Computed: archived/completed final-day tests may claim immediately,
        // while active Day 14 done shows "available tomorrow".
        var isTestedToday = status === 'done';
        // For external tests, take the max of the API value and any locally-advanced value so
        // that a proof submission that hasn't propagated to the backend yet doesn't cause the
        // computed field `external_control_day_due` to oscillate between API and local state
        // on every loadTasks() poll (which would force renderTests() on every poll).
        var apiTestingDays = Number(app.testing_days || 0);
        var calTestingDay = (app.start_date && typeof getUserTestingDay === 'function')
            ? getUserTestingDay(app.start_date, app.testing_days)
            : null;
        var testingDays = (Number.isFinite(calTestingDay) && calTestingDay > 0)
            ? calTestingDay
            : (isExternal && existingTest ? Math.max(apiTestingDays, Number(existingTest.testing_days || 0)) : apiTestingDays);
        var skipsCount = countGrantSkips(app);
        if (shouldPreserveLocalDoneToday) {
            skipsCount = Number(existingTest.skips_count || 0);
        }
        var resolvedCheckinsCount = shouldPreserveLocalDoneToday
            ? Math.max(Number(app.checkins_count || 0), Number(existingTest.checkins_count || 0))
            : Number(app.checkins_count || 0);
        var resolvedSkipsCount = shouldPreserveLocalDoneToday
            ? Number(existingTest.skips_count || 0)
            : Number(app.skips_count || 0);
        var resolvedDailyTimeline = shouldPreserveLocalDoneToday
            ? (existingTest.daily_timeline || app.daily_timeline || '')
            : (app.daily_timeline || '');
        var resolvedLastCheckDate = shouldPreserveLocalDoneToday
            ? (existingTest.last_check_date || today)
            : (shouldTreatFastTrackFirstDayAsDone ? today : (app.last_check_date || null));
        var isAppClosed = !isExternal && (appStatus !== 'active' && !isPendingCompletion);
        var isTestClosed = !isExternal && (progressStatus !== 'active') && !isSoftTail;
        var canEverClaim = !isExternal && !app.live_bridge && !isSoftTail && !app.grant_claimed && skipsCount <= 3 && app.progress_id;

        var hasCompletedFull14Days = (testingDays >= 15) || (testingDays === 14 && isTestedToday);
        var isGrantAvailableTomorrow = !!(canEverClaim && !isPendingCompletion && testingDays === 14 && isTestedToday);
        var isReadyToClaim = !!(canEverClaim && testingDays >= 15);
        var earlyFinishCheckinsSource = { checkins_count: resolvedCheckinsCount };
        var isEarlyFinish = !!(!app.live_bridge && (isAppClosed || isTestClosed) && !isSoftTail && !app.grant_claimed && !hasCompletedFull14Days && (typeof qualifiesEarlyFinishGrant === 'function'
            ? qualifiesEarlyFinishGrant(earlyFinishCheckinsSource, testingDays, skipsCount)
            : (resolvedCheckinsCount >= 3 && skipsCount <= 3)));

        if (isSoftTail) {
            status = 'done';
        } else if (isArchivedOrCompleted && !isReadyToClaim && !isGrantAvailableTomorrow && !isEarlyFinish) {
            status = 'done';
        }        
        return {
            reviewRejected: !!(app && app.rewards_summary && app.rewards_summary.review_rejected),
            id: mappedId,
            real_app_id: Number(app.app_id || 0) || null,
            progress_id: app.progress_id,
            phase: app.phase || 'testing',
            live_bridge: app.live_bridge || null,
            name: app.name,
            package: app.package_name,
            icon_url: app.icon_url,
            google_group_url: app.google_group_url,
            instructions: app.instructions,
            app_type: app.app_type === 'paid' ? 'paid' : 'free',
            owner_comment_visible: app.owner_comment_visible !== false,
            test_access_enabled: app.test_access_enabled !== false,
            test_login: app.test_login || '',
            test_password: app.test_password || '',
            test_credentials_note: app.test_credentials_note || '',
            status: status,
            confirmed_checkin_view_date: sameParticipation ? (existingTest.confirmed_checkin_view_date || '') : '',
            start_date: app.start_date,
            owner_id: Number(app.owner_id || 0),
            owner_username: app.owner_username,
            owner_full_name: app.owner_full_name || '',
            owner_avatar_url: app.owner_avatar_url || null,
            owner_karma: Number(app.owner_karma || 0),
            owner_reliability_index: app.owner_reliability_index !== undefined && app.owner_reliability_index !== null ? Number(app.owner_reliability_index) : null,
            owner_avg_handle_hours: (app.owner_avg_handle_hours == null || app.owner_avg_handle_hours === '')
                ? null
                : Number(app.owner_avg_handle_hours),
            owner_pending_open: Math.max(0, Number(app.owner_pending_open || 0) || 0),
            owner_accepted_total: Math.max(0, Number(app.owner_accepted_total || 0) || 0),
            owner_acceptance_rate_pct: (app.owner_acceptance_rate_pct == null || app.owner_acceptance_rate_pct === '')
                ? null
                : Number(app.owner_acceptance_rate_pct),
            active_testers_count: app.active_testers_count,
            eligible_testers_count: Number(app.eligible_testers_count || 0),
            days_since_publish: app.days_since_publish,
            created_at: app.created_at || null,
            google_sync_day: app.google_sync_day || 0,
            sync_message: app.sync_message || '',
            sync_notification_sent: !!app.sync_notification_sent,
            last_owner_activity: app.last_owner_activity || null,
            checkins_count: resolvedCheckinsCount,
            skips_count: resolvedSkipsCount,
            consecutive_skips: Number(app.consecutive_skips != null ? app.consecutive_skips : 0),
            is_mutual_debt: !!app.is_mutual_debt,
            mutual_debt_holder: app.mutual_debt_holder || '',
            exchange_state: app.exchange_state || null,
            partner_testing_days: Number(app.partner_testing_days || 0),
            partner_start_date: app.partner_start_date || null,
            partner_skips: Number(app.partner_skips || 0),
            partner_consecutive_skips: Number(app.partner_consecutive_skips || 0),
            partner_checkins: Number(app.partner_checkins || 0),
            partner_active: app.partner_active === true,
            partner_progress_status: app.partner_progress_status || '',
            last_sync_date: app.last_sync_date || null,
            testing_days: testingDays,
            access_pause_days: Number(app.access_pause_days || 0),
            exact_daily_reward: typeof app.exact_daily_reward !== 'undefined' ? Number(app.exact_daily_reward) : 0,
            grant_claimed: !!app.grant_claimed,
            progress_status: app.progress_status || 'active',
            is_kicked_soft: isKickedSoft,
            is_unlinked_soft: isUnlinkedSoft,
            is_soft_tail: isSoftTail,
            leave_reason: app.leave_reason || '',
            app_status: app.app_status || 'active',
            is_pending_completion: isPendingCompletion,
            join_type: app.join_type || 'invite',
            target_lang: app.target_lang || 'ALL',
            test_mode: app.test_mode === 'email_list' ? 'email_list' : 'google_group',
            is_setup_completed: app.is_setup_completed !== false,
            daily_timeline: resolvedDailyTimeline,
            archive_reason: app.archive_reason || null,
            bounty_per_tester: app.bounty_per_tester || 0,
            paid_protection_days: Number(app.purchased_protection_days || app.paid_protection_days || 0),
            protection_bust_pool: Number(app.protection_bust_pool || 0),
            consumed_pending_hours: Number(app.consumed_pending_hours || 0),
            pending_completion_started_at: app.pending_completion_started_at || null,
            last_check_date: resolvedLastCheckDate,
            today_proof_id: Number(app.today_proof_id || 0) || null,
            issue_reported_at: app.issue_reported_at || null,
            issue_reason: app.issue_reason || '',
            issue_fixed_at: app.issue_fixed_at || null,
            reciprocal_app_id: app.reciprocal_app_id || null,
            reciprocal_app_name: app.reciprocal_app_name || '',
            reciprocal_app_status: app.reciprocal_app_status || '',
            reciprocal_app_package_name: app.reciprocal_app_package_name || '',
            reciprocal_app_play_store_url: app.reciprocal_app_play_store_url || '',
            run_iteration: Number(app.run_iteration || 1),
            play_store_url: app.play_store_url || '',
            has_clicked_store: existingTest ? !!existingTest.has_clicked_store : false,
            request_reviews: app.request_reviews !== false,
            play_feedback_submitted: !!app.play_feedback_submitted,
            play_review_status: String(app.play_review_status || (app.play_feedback_submitted ? 'pending' : 'none')).toLowerCase(),
            play_review_screenshot_url: (function() {
                var apiUrl = String(app.play_review_screenshot_url || '').trim();
                var localUrl = existingTest ? String(existingTest.play_review_screenshot_url || '').trim() : '';
                try {
                    var sessionRaw = sessionStorage.getItem('playReviewRetry:' + String(Number(mappedId) || 0));
                    var session = sessionRaw ? JSON.parse(sessionRaw) : null;
                    var sessionUrl = session && session.screenshotUrl ? String(session.screenshotUrl).trim() : '';
                    if (sessionUrl) return sessionUrl;
                } catch (e) {}
                // Keep a freshly uploaded local URL if API snapshot is still stale/empty.
                return apiUrl || localUrl || '';
            })(),
            rewards_summary: (app && typeof app.rewards_summary === 'object' && app.rewards_summary)
                ? {
                    checkin_karma: Number(app.rewards_summary.checkin_karma || 0),
                    review_platform_karma: Number(app.rewards_summary.review_platform_karma || 0),
                    owner_karma_good: Number(app.rewards_summary.owner_karma_good || 0),
                    owner_karma_bug: Number(app.rewards_summary.owner_karma_bug || 0),
                    owner_karma_overtime: Number(app.rewards_summary.owner_karma_overtime || 0),
                    owner_karma_total: Number(app.rewards_summary.owner_karma_total || 0),
                    feedback_karma: Number(app.rewards_summary.feedback_karma || 0),
                    feedback_bust: Number(app.rewards_summary.feedback_bust || 0),
                    review_owner_boost_bust: Number(app.rewards_summary.review_owner_boost_bust || 0),
                    review_owner_boost_karma: Number(app.rewards_summary.review_owner_boost_karma || 0),
                    review_owner_boost_count: Number(app.rewards_summary.review_owner_boost_count || 0),
                    review_marked: !!app.rewards_summary.review_marked,
                    review_rejected: !!app.rewards_summary.review_rejected,
                    total_karma: Number(app.rewards_summary.total_karma || 0),
                    total_bust: Number(app.rewards_summary.total_bust || 0),
                }
                : {
                    checkin_karma: 0,
                    review_platform_karma: 0,
                    owner_karma_good: 0,
                    owner_karma_bug: 0,
                    owner_karma_overtime: 0,
                    owner_karma_total: 0,
                    feedback_karma: 0,
                    feedback_bust: 0,
                    review_owner_boost_bust: 0,
                    review_owner_boost_karma: 0,
                    review_owner_boost_count: 0,
                    review_marked: !!app.play_feedback_submitted,
                    review_rejected: false,
                    total_karma: 0,
                    total_bust: 0,
                },
            play_feedback_submitted_pending: (function() {
                if (!!(app && app.rewards_summary && app.rewards_summary.review_rejected)) return false;
                if (existingTest) {
                    return !!(existingTest.play_feedback_submitted_pending || existingTest.play_feedback_submitted);
                }
                return !!app.play_feedback_submitted;
            })(),
            owner_language: app.owner_language || null,
            owner_country: app.owner_country || '',
            isTestedToday: isTestedToday,
            isGrantAvailableTomorrow: isGrantAvailableTomorrow,
            isReadyToClaim: isReadyToClaim,
            isEarlyFinish: isEarlyFinish,
            is_external: isExternal,
            external_source: app.external_source || '',
            external_package_name: app.external_package_name || app.package_name || '',
            external_owner_telegram_id: Number(app.external_owner_telegram_id || app.owner_id || 0),
            external_category: app.external_category || 'APP',
            external_guest_app_id: app.external_guest_app_id || '',
            external_source_app_id: Number(app.external_source_app_id || 0) || null,
            added_by_tester_id: Number(app.added_by_tester_id || 0),
            external_last_completed_control_day: Number(app.external_last_completed_control_day || 0),
            external_days_since_last_completed: app.external_days_since_last_completed === null || typeof app.external_days_since_last_completed === 'undefined'
                ? null
                : Number(app.external_days_since_last_completed || 0),
            external_control_day_due: !!(isExternal && isMandatoryScreenshotDay(testingDays)),
            control_proof_catchups: Array.isArray(app.control_proof_catchups)
                ? app.control_proof_catchups.map(function(item) {
                    return {
                        id: Number(item && item.id || 0),
                        missed_testing_day: Number(item && item.missed_testing_day || 0),
                    };
                }).filter(function(item) { return item.id > 0 && item.missed_testing_day > 0; })
                : [],
            screenshot_boost_campaign: app.screenshot_boost_campaign || null,
        };
    });
}

async function _loadTasksImpl(options) {
    var shouldMarkBackgroundSync = !!(options && options.backgroundSync);
    var wasTestsLoadedBeforeRequest = _testsLoadedOnce;
    beginTestsListRefresh();
    if (shouldMarkBackgroundSync) {
        beginBackgroundSync('tests');
    }
    _apiStart();
    try {
        var initQ = 'init_data=' + encodeURIComponent(getTelegramInitDataRaw());
        var response = await fetchWithRetry(API_BASE + '/tasks/' + userId + '?' + initQ);
        if (!response.ok) throw await buildHttpStatusError(response, 'networkError');
        var data = await response.json();
        _userEmail = (typeof canonicalizeTesterEmail === 'function')
            ? canonicalizeTesterEmail(data.user_email)
            : String(data.user_email || '').trim();
        window.App.userEmail = _userEmail;
        if (typeof data.email_projects_enabled === 'boolean') {
            window.App.emailProjectsEnabled = data.email_projects_enabled;
        }
        if (typeof syncSettingsEmailRowUi === 'function') {
            try { syncSettingsEmailRowUi(); } catch (e) {}
        }
        var nextTests = _mapTestsFromApi(data);
        // Offers live on GET /api/offers/incoming (bootstrap + 30s poll).
        // /api/tasks no longer embeds incoming_offers; missing key must not wipe the inbox.
        var nextOffers = Array.isArray(data.incoming_offers) ? data.incoming_offers : null;

        // Rebuild the lists only when the API snapshot actually changed.
        var changedTestIds = _changedTestIds(myTests, nextTests);
        var testsChanged = changedTestIds.length > 0;
        if (testsChanged && window.LiveExchanges) window.LiveExchanges.load(true);
        if (testsChanged || !wasTestsLoadedBeforeRequest) {
            myTests = nextTests;
            markTestsViewDirty();
            var pendingHandled = typeof clearCompletedPendingFeedbackCheckins === 'function'
                && clearCompletedPendingFeedbackCheckins();
            if (!pendingHandled) {
                if (isTabCurrentlyActive('tests')) renderTests(true);
                if (typeof window.renderShowcaseActiveTests === 'function') window.renderShowcaseActiveTests(true);
            }
            if (testsChanged && typeof renderBountyFeed === 'function') renderBountyFeed(true);
            if (testsChanged && typeof renderMutualFeed === 'function') renderMutualFeed(true);
        } else if (typeof clearCompletedPendingFeedbackCheckins === 'function') {
            clearCompletedPendingFeedbackCheckins();
        }

        if (nextOffers !== null) {
            var offersChanged = JSON.stringify(incomingOffers) !== JSON.stringify(nextOffers);
            if (offersChanged || !_offersLoadedOnce) {
                incomingOffers = nextOffers;
                setOffersCache(incomingOffers);
                _offersLoadedOnce = true;
                _offersLoadError = false;
                renderIncomingOffers();
            }
        }

        // Update cache
        persistTestsCacheSnapshot();
        _testsLoadedOnce = true;
        _lastFetchTimes.tests = Date.now();
        loadReliabilitySummary(true).catch(function() {});

    } catch (error) {
        console.error('Error loading tasks:', error);
        if (_testsLoadedOnce && myTests.length > 0) {
            // Have data from cache, just show error toast
            _showNonCriticalLoaderToast(getApiErrorMessage(error && error.message, 'networkError'), 'tasks');
        } else {
            showRetry('tests-list', 'loadTasks()');
        }
        if (!_offersLoadedOnce) {
            incomingOffers = getOffersCache() || [];
            _offersLoadedOnce = true;
            _offersLoadError = incomingOffers.length === 0;
        }
        renderIncomingOffers();
    } finally {
        _apiEnd();
        if (shouldMarkBackgroundSync) {
            endBackgroundSync('tests');
        }
        endTestsListRefresh();
    }
}

async function loadMutualFeed() {
    if (_marketInFlight.mutual) {
        return _marketInFlight.mutual;
    }

    hydrateMarketFromCache();
    const hasLocalData = Array.isArray(mutualSeeking) && mutualSeeking.length > 0
        || Array.isArray(mutualPrelaunch) && mutualPrelaunch.length > 0;
    if (!hasThrottleWindowPassed('mutual') && hasLocalData) {
        renderMutualFeed();
        return;
    }

    const requestPromise = _loadMutualFeedImpl({ backgroundSync: hasLocalData || hasMarketCache(), forceSkeleton: _marketForceSkeleton });
    _marketInFlight.mutual = requestPromise;
    try {
        await requestPromise;
    } finally {
        if (_marketInFlight.mutual === requestPromise) {
            _marketInFlight.mutual = null;
        }
        renderMutualFeed();
    }
}

async function _loadMutualFeedImpl(options) {
    const cached = getMarketCache();
    const hasMutualCache = !!(cached && cached.mutual);
    const shouldMarkBackgroundSync = !!(options && options.backgroundSync);
    const shouldShowSkeleton = !!(options && options.forceSkeleton);
    const hadVisibleData = (Array.isArray(mutualSeeking) && mutualSeeking.length > 0)
        || (Array.isArray(mutualPrelaunch) && mutualPrelaunch.length > 0)
        || (Array.isArray(mutualReturns) && mutualReturns.length > 0);

    if (hasMutualCache) {
        mutualSeeking = cached.mutual.seeking || [];
        mutualPrelaunch = cached.mutual.prelaunch || [];
        mutualIsolated = cached.mutual.isolated || [];
        mutualReturns = cached.mutual.returns || [];
        renderMutualFeed();
        if (window.renderMutualReturns) {
            window.renderMutualReturns(mutualReturns);
        }
    } else if (shouldShowSkeleton) {
        showSkeleton('mutual-seeking-list');
        showSkeleton('mutual-prelaunch-list');
        const returnsContainer = document.getElementById('mutual-returns-container');
        if (returnsContainer) {
            returnsContainer.style.display = '';
            showSkeleton('mutual-returns-list');
        }
    }

    if (shouldMarkBackgroundSync) {
        beginBackgroundSync('market');
    }
    _apiStart();
    try {
        const response = await fetchWithRetry(`${API_BASE}/feed/mutual/${userId}?init_data=${encodeURIComponent(getTelegramInitDataRaw())}`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();

        const nextMutual = {
            seeking: data.seeking || [],
            prelaunch: data.prelaunch || [],
            isolated: Array.isArray(data.isolated) ? data.isolated : [],
            returns: data.returns || [],
        };
        const nextCount = nextMutual.seeking.length + nextMutual.prelaunch.length + nextMutual.returns.length;
        const prevMutual = cached && cached.mutual ? cached.mutual : null;
        const changed = JSON.stringify(prevMutual) !== JSON.stringify(nextMutual);

        mutualSeeking = nextMutual.seeking;
        mutualPrelaunch = nextMutual.prelaunch;
        mutualIsolated = nextMutual.isolated;
        mutualReturns = nextMutual.returns;
        renderMutualFeed();
        if (window.renderMutualReturns) {
            window.renderMutualReturns(mutualReturns);
        }

        _resolveMarketResponse('mutual', nextCount, hadVisibleData);

        if (!hasMutualCache || changed) {
            const nextCache = Object.assign({}, cached || {});
            nextCache.mutual = nextMutual;
            nextCache.ts = Date.now();
            setMarketCache(nextCache);
        }
        markMarketFetchSuccess('mutual');
        window._marketLoadedOnce = true;
    } catch (error) {
        console.error('Error loading mutual feed:', error);
        const hasLocalData = Array.isArray(mutualSeeking) && mutualSeeking.length > 0
            || Array.isArray(mutualPrelaunch) && mutualPrelaunch.length > 0;
        if (!hasLocalData) {
            _showNonCriticalLoaderToast(getApiErrorMessage(error && error.message, 'networkError'), 'mutual_feed');
            showRetry('mutual-seeking-list', 'forceRefreshMarket()');
            showRetry('mutual-prelaunch-list', 'forceRefreshMarket()');
            const returnsContainer = document.getElementById('mutual-returns-container');
            if (returnsContainer) {
                returnsContainer.style.display = '';
                showRetry('mutual-returns-list', 'forceRefreshMarket()');
            }
        } else {
            _showNonCriticalLoaderToast(getApiErrorMessage(error && error.message, 'networkError'), 'mutual_feed');
        }
    } finally {
        _apiEnd();
        if (shouldMarkBackgroundSync) {
            endBackgroundSync('market');
        }
    }
}

async function loadBountyFeed() {
    if (_marketInFlight.bounty) {
        return _marketInFlight.bounty;
    }

    hydrateMarketFromCache();
    const hasLocalData = Array.isArray(bountyContracts) && bountyContracts.length > 0;
    if (!hasThrottleWindowPassed('bounty') && hasLocalData) {
        renderBountyFeed();
        return;
    }

    const requestPromise = _loadBountyFeedImpl({ backgroundSync: hasLocalData || hasMarketCache(), forceSkeleton: _marketForceSkeleton });
    _marketInFlight.bounty = requestPromise;
    try {
        await requestPromise;
    } finally {
        if (_marketInFlight.bounty === requestPromise) {
            _marketInFlight.bounty = null;
        }
        renderBountyFeed();
    }
}

async function _loadBountyFeedImpl(options) {
    const cached = getMarketCache();
    const hasBountyCache = !!(cached && cached.bounty && Array.isArray(cached.bounty.contracts));
    const shouldMarkBackgroundSync = !!(options && options.backgroundSync);
    const shouldShowSkeleton = !!(options && options.forceSkeleton);
    const hadVisibleData = Array.isArray(bountyContracts) && bountyContracts.length > 0;

    if (hasBountyCache && !hadVisibleData) {
        bountyContracts = cached.bounty.contracts || [];
        renderBountyFeed();
    } else if (shouldShowSkeleton && !hadVisibleData) {
        showSkeleton('bounty-list');
    }

    if (shouldMarkBackgroundSync) {
        beginBackgroundSync('market');
    }
    _apiStart();
    try {
        const response = await fetchWithRetry(`${API_BASE}/feed/bounty/${userId}?init_data=${encodeURIComponent(getTelegramInitDataRaw())}`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();

        const nextBounty = {
            contracts: data.contracts || [],
        };
        const nextCount = nextBounty.contracts.length;
        const prevBounty = cached && cached.bounty ? cached.bounty : null;
        const changed = JSON.stringify(prevBounty) !== JSON.stringify(nextBounty);
        const canApply = _resolveMarketResponse('bounty', nextCount, hadVisibleData);

        if (canApply && (!hasBountyCache || changed)) {
            bountyContracts = nextBounty.contracts;
            renderBountyFeed();
        }

        if (canApply) {
            const nextCache = Object.assign({}, cached || {});
            nextCache.bounty = nextBounty;
            nextCache.ts = Date.now();
            setMarketCache(nextCache);
        }
        markMarketFetchSuccess('bounty');
    } catch (error) {
        console.error('Error loading bounty feed:', error);
        const hasLocalData = Array.isArray(bountyContracts) && bountyContracts.length > 0;
        if (!hasLocalData) {
            _showNonCriticalLoaderToast(getApiErrorMessage(error && error.message, 'networkError'), 'bounty_feed');
            showRetry('bounty-list', 'forceRefreshMarket()');
        } else {
            _showNonCriticalLoaderToast(getApiErrorMessage(error && error.message, 'networkError'), 'bounty_feed');
        }
    } finally {
        _apiEnd();
        if (shouldMarkBackgroundSync) {
            endBackgroundSync('market');
        }
    }
}

async function forceRefreshMarket() {
    if (window.LiveMarket) window.LiveMarket.refresh();
    if (tg.HapticFeedback) tg.HapticFeedback.impactOccurred('light');
    resetMarketFetchThrottle();
    resetMarketFeedStates();
    setMarketForceSkeleton(true);

    var hasMutualData = (Array.isArray(mutualSeeking) && mutualSeeking.length > 0)
        || (Array.isArray(mutualPrelaunch) && mutualPrelaunch.length > 0);
    var hasBountyData = Array.isArray(bountyContracts) && bountyContracts.length > 0;
    if (!hasMutualData) {
        showSkeleton('mutual-seeking-list');
        showSkeleton('mutual-prelaunch-list');
    }
    if (!hasBountyData) {
        showSkeleton('bounty-list');
    }
    try {
        var refreshJobs = [loadMutualFeed(), loadBountyFeed()];
        if (typeof loadGuestApps === 'function' && _guestProjectsExpanded) {
            refreshJobs.push(loadGuestApps({ force: true }));
        }
        await Promise.all(refreshJobs);
    } catch (error) {
        console.error('Force refresh market error:', error);
    } finally {
        setMarketForceSkeleton(false);
    }
}

async function loadEvents(retryCount = 0) {
    _apiStart();
    try {
        const response = await fetch(`${API_BASE}/events`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        communityEvents = data.events || [];
        renderEvents();
    } catch (error) {
        console.error('Error loading events:', error);
        if (retryCount < 2) {
            const delay = (retryCount + 1) * 2000;
            setTimeout(() => loadEvents(retryCount + 1), delay);
        } else {
            communityEvents = [];
            renderEvents();
        }
    } finally {
        _apiEnd();
    }
}

async function loadProjects(isBackground, force) {
    if (_projectsInFlight) {
        return _projectsInFlight;
    }

    // SWR: render from cache immediately
    if (!_projectsLoadedOnce) {
        var cached = getProjectsCache();
        if (cached && Array.isArray(cached.projects)) {
            myProjects = cached.projects;
            visibilityStats = cached.visibilityStats || {};
            if(window.SmartTopBar)SmartTopBar.refresh();
            if (typeof cached.is_community_member !== 'undefined') {
                window.isCommunityMember = !!cached.is_community_member;
                if (window.ProofPing && typeof window.ProofPing.setCommunityMember === 'function') {
                    window.ProofPing.setCommunityMember(window.isCommunityMember);
                }
            }
            _projectsLoadedOnce = true;
            myProjectsLoadError = false;
            markProjectsViewDirty();
            renderProjects();
            if (typeof window.updateOwnerAccessIssueBanner === 'function') {
                window.updateOwnerAccessIssueBanner();
            }
        }
    }

    // Throttle background refreshes
    if (isBackground && !force && _projectsLoadedOnce && (Date.now() - (_lastFetchTimes.projects || 0)) < PROJECTS_FETCH_THROTTLE_MS) {
        return;
    }

    if (!_projectsLoadedOnce && !isBackground) {
        showSkeleton('projects-list');
    }

    var requestPromise = _loadProjectsImpl({ backgroundSync: !!isBackground || _projectsLoadedOnce || hasProjectsCache() });
    _projectsInFlight = requestPromise;
    try {
        await requestPromise;
    } finally {
        if (_projectsInFlight === requestPromise) {
            _projectsInFlight = null;
        }
    }
}

function _projectSnapshotId(project) {
    return Number(project && (project.id || project.app_id) || 0);
}

function _changedProjectIds(previousProjects, nextProjects) {
    var previousById = Object.create(null);
    var nextById = Object.create(null);
    (Array.isArray(previousProjects) ? previousProjects : []).forEach(function(project) {
        var id = _projectSnapshotId(project);
        if (id) previousById[id] = project;
    });
    (Array.isArray(nextProjects) ? nextProjects : []).forEach(function(project) {
        var id = _projectSnapshotId(project);
        if (id) nextById[id] = project;
    });

    var ids = new Set(Object.keys(previousById).concat(Object.keys(nextById)));
    return Array.from(ids).filter(function(id) {
        var previous = previousById[id], next = nextById[id];
        if (previous?.phase === 'live' && next?.phase === 'live' && window.LiveProjectWorkspace) {
            // The mounted card owns campaign data. Compare only dashboard fields,
            // and let the metrics component apply its own snapshot below.
            var fields = Object.keys(next).filter(function(key) { return key !== 'live_metrics'; });
            var projectFields = function(record) { return fields.map(function(key) { return record[key]; }); };
            return JSON.stringify(projectFields(previous)) !== JSON.stringify(projectFields(next));
        }
        return JSON.stringify(previous || null) !== JSON.stringify(next || null);
    }).map(Number);
}

function _refreshProjectActivityData(projects, forceRefresh) {
    if (!window.ProjectToday) return;
    (Array.isArray(projects) ? projects : []).forEach(function(project) {
        var appId = _projectSnapshotId(project);
        if (!appId) return;
        if (typeof window.ProjectToday.refresh === 'function') {
            // Revalidate through ProjectToday instead of dropping its cache.
            // refresh() retains the painted snapshot until a whole fresh result
            // arrives, so dynamic filters never flash into an empty state.
            window.ProjectToday.refresh(appId, { maxAgeMs: forceRefresh ? 90000 : 0 });
        } else if (typeof window.ProjectToday.invalidate === 'function') {
            window.ProjectToday.invalidate(appId);
        }
    });
}

async function publishProjectToMarket(projectId) {
    if (!projectId) return null;

    var actionKey = 'publish_market_' + projectId;
    if (_pendingActions.has(actionKey)) return null;
    _pendingActions.add(actionKey);

    _apiStart();
    try {
        var response = await fetch(`${API_BASE}/projects/${projectId}/publish_to_market`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                owner_id: userId,
                init_data: (typeof getTelegramInitDataRaw === 'function') ? getTelegramInitDataRaw() : ((tg && tg.initData) || ''),
            })
        });
        var data = await response.json();
        if (!response.ok || data.status !== 'success') {
            handleApiError(getBackendErrorCode(data), data && data.details ? data.details : {});
            return null;
        }
        var project = (myProjects || []).find(function(item) {
            return Number(item.id) === Number(projectId);
        });
        if (project) {
            project.published_to_market_at = data.published_to_market_at || new Date().toISOString();
        }
        if (tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
        showToast(window.t('invitePublishSuccess', {}, lang));
        if (window.renderProjects) window.renderProjects(true);
        refreshOpenModals();
        return data.topic_link || true;
    } catch (error) {
        console.error('Publish to market error:', error);
        handleApiError('network_error');
        return null;
    } finally {
        _apiEnd();
        _pendingActions.delete(actionKey);
    }
}

function _mapProjectsFromApi(data, proofPingReadRevision, feedbackReadRevision) {
    var mappedProjects = (data.projects || []).map(function(project) {
        var testers = Array.isArray(project.testers) ? project.testers : [];
        var hasAccessError = testers.some(function(tester) {
            return !!tester.issue_reported_at && !tester.issue_fixed_at;
        });
        var isAcceptingNewTesters = project.is_accepting_new_testers !== false;
        var visibilityMode = 'public';
        if (project.is_visible === false && !isAcceptingNewTesters) {
            visibilityMode = 'isolated';
        } else if (project.is_visible === false) {
            visibilityMode = 'hidden_manual';
        }
        var mappedTesters = testers.map(function(tester) {
            return Object.assign({}, tester, {
                progress_id: Number(tester.progress_id || 0),
                live_bridge: tester.live_bridge || null,
                tester_id: Number(tester.tester_id || 0),
                avatar_url: tester.avatar_url || null,
                tester_avatar_url: tester.avatar_url || null,
                checkins_count: Number(tester.checkins_count || 0),
                skips_count: Number(tester.skips_count || 0),
                consecutive_skips: Number(tester.consecutive_skips != null
                    ? tester.consecutive_skips
                    : (typeof calculateConsecutiveSkips === 'function'
                        ? calculateConsecutiveSkips(tester)
                        : 0)),
                created_at: tester.created_at || tester.progress_created_at || null,
                is_external: !!tester.is_external,
                is_guest_tester: !!tester.is_guest_tester,
                external_source: tester.external_source || '',
                external_package_name: tester.external_package_name || '',
                external_guest_app_id: tester.external_guest_app_id || '',
                external_last_completed_control_day: Number(tester.external_last_completed_control_day || 0),
                external_days_since_last_completed: tester.external_days_since_last_completed === null || typeof tester.external_days_since_last_completed === 'undefined'
                    ? null
                    : Number(tester.external_days_since_last_completed || 0),
                reciprocal_app_id: Number(tester.reciprocal_app_id || 0) || null,
                reciprocal_app_name: tester.reciprocal_app_name || '',
                reciprocal_app_status: tester.reciprocal_app_status || '',
                reciprocal_app_package_name: tester.reciprocal_app_package_name || '',
                karma: tester.karma == null || tester.karma === '' ? null : Number(tester.karma),
            });
        });
        return {
            id: project.app_id,
            status: hasAccessError ? 'access_error' : (project.status || 'active'),
            app_status: project.status || 'active',
            name: project.name,
            package: project.package_name,
            icon_url: project.icon_url,
            google_group_url: project.google_group_url,
            instructions: project.instructions || '',
            app_type: project.app_type === 'paid' ? 'paid' : 'free',
            owner_comment_visible: project.owner_comment_visible !== false,
            test_access_enabled: project.test_access_enabled !== false,
            test_login: project.test_login || '',
            test_password: project.test_password || '',
            test_credentials_note: project.test_credentials_note || '',
            access_issue_kind: (function() {
                if (String(project.access_issue_kind || '') === 'paid_license_misconfigured') return 'paid_license_misconfigured';
                var paid = mappedTesters.some(function(tester) {
                    return !!tester.issue_reported_at && !tester.issue_fixed_at && (
                        String(tester.issue_kind || '') === 'paid_license_misconfigured'
                        || String(tester.issue_reason || '').startsWith('paid_license_misconfigured')
                    );
                });
                return paid ? 'paid_license_misconfigured' : '';
            })(),
            testers: mappedTesters,
            is_visible: project.is_visible !== false,
            is_accepting_new_testers: isAcceptingNewTesters,
            visibility_mode: visibilityMode,
            created_at: project.created_at || null,
            likes: project.likes || [],
            reward_history: Array.isArray(project.reward_history) ? project.reward_history : [],
            reward_owner_local_date: project.reward_owner_local_date || null,
            rewarded_today_tester_ids: Array.isArray(project.rewarded_today_tester_ids)
                ? project.rewarded_today_tester_ids.map(function(id) { return Number(id || 0); }).filter(function(id) { return id > 0; })
                : [],
            likes_used: project.likes_used || 0,
            likes_max: project.likes_max || 3,
            thanks_used: project.thanks_used || 0,
            thanks_max: project.thanks_max || 2,
            special_used: project.special_used || 0,
            special_max: project.special_max || 1,
            mode: project.mode || 'mutual',
            test_mode: project.test_mode === 'email_list' ? 'email_list' : 'google_group',
            accepts_email_testers: !!project.accepts_email_testers,
            target_lang: project.target_lang || 'ALL',
            request_reviews: project.request_reviews !== false,
            proof_ping_enabled: project.proof_ping_enabled !== false,
            min_android_version: Number(project.min_android_version || 0),
            limit_mutual: project.limit_mutual || 0,
            limit_bounty: project.limit_bounty || 0,
            bounty_per_tester: project.bounty_per_tester || 0,
            google_sync_day: project.google_sync_day || 0,
            sync_message: project.sync_message || '',
            is_setup_completed: project.is_setup_completed !== false,
            last_sync_date: project.last_sync_date || null,
            sync_notification_sent: !!project.sync_notification_sent,
            last_owner_activity: project.last_owner_activity || null,
            published_to_market_at: project.published_to_market_at || null,
            last_mass_invite_at: project.last_mass_invite_at || null,
            last_mass_invite_sent_count: Number(project.last_mass_invite_sent_count || 0),
            run_iteration: Number(project.run_iteration || 1),
            feedback_new_count: Number(project.feedback_new_count || 0),
            feedback_total_count: Number(project.feedback_total_count || 0),
            bugs_new_count: Number(project.bugs_new_count || 0),
            bugs_total_count: Number(project.bugs_total_count || 0),
            ideas_new_count: Number(project.ideas_new_count || 0),
            ideas_total_count: Number(project.ideas_total_count || 0),
            reviews_new_count: Number(project.reviews_new_count || 0),
            reviews_total_count: Number(project.reviews_total_count || 0),
            impressions_new_count: Number(project.impressions_new_count || 0),
            impressions_total_count: Number(project.impressions_total_count || 0),
            // Keep the lightweight coverage aggregate returned by the
            // dashboard API. Dropping this object made the card render five
            // zeroes even though the detailed coverage endpoint had data.
            results_summary: Object.assign({
                models_count: 0,
                android_range: '',
                countries_count: 0,
                screenshots_count: 0,
                checkins_count: 0,
                coverage_tuples: [],
                countries_list: [],
            }, project.results_summary || {}),
            guest_testers_count: Number(project.guest_testers_count || 0),
            verified_testers_count: Number(project.verified_testers_count || 0),
            twelve_verified_testers_at: project.twelve_verified_testers_at || null,
            paid_protection_days: Number(project.purchased_protection_days || project.paid_protection_days || 0),
            protection_bust_pool: Number(project.protection_bust_pool || 0),
            consumed_pending_hours: Number(project.consumed_pending_hours || 0),
            pending_completion_started_at: project.pending_completion_started_at || null,
            phase: project.phase || 'testing',
            live_balance_bust: Number(project.live_balance_bust || 0),
            live_daily_burn_bust: Number(project.live_daily_burn_bust || 0),
            play_store_raw: project.play_store_raw || null,
            play_store_synced_at: project.play_store_synced_at || null,
            live_metrics: project.live_metrics || null,
            live_activated_at: project.live_activated_at || null,
            screenshot_boost_campaign: project.screenshot_boost_campaign || null,
            smart_ping_sent_at: project.smart_ping_sent_at || null,
            smart_ping_cost_bust: Number(project.smart_ping_cost_bust) || null,
        };
    });
    if (window.ProofPing && typeof window.ProofPing.reconcileProjects === 'function') {
        window.ProofPing.reconcileProjects(mappedProjects, proofPingReadRevision);
    }
    if (typeof reconcileSettledProjectFeedbackCounters === 'function') {
        reconcileSettledProjectFeedbackCounters(mappedProjects, feedbackReadRevision);
    }
    return mappedProjects;
}

function _mapStatsFromApi(data) {
    var contribution = (data && data.contribution) || {};
    var previousSeason = (visibilityStats && visibilityStats.contribution_season) || null;
    return {
        ownerKarma: data.karma || 0,
        avg_handle_hours: data.avg_handle_hours ?? null,
        acceptance_rate_pct: data.acceptance_rate_pct ?? null,
        feedback_sent_counts: data.feedback_sent_counts || null,
        deltas_7d: data.deltas_7d || null,
        rank: data.rank || 0,
        total_developers: data.total_developers || 0,
        my_active_tests: data.my_active_tests || 0,
        my_total_tests: data.my_total_tests || 0,
        balance_bust: data.balance_bust || 0,
        top_thresholds: data.top_thresholds || {},
        completed_tests: data.completed_tests || 0,
        total_expected_checkins: data.total_expected_checkins || 0,
        total_actual_checkins: data.total_actual_checkins || 0,
        golden_count: data.golden_count || 0,
        grant_tests_count: data.grant_tests_count || 0,
        reliability_index: typeof data.reliability_index !== 'undefined' ? data.reliability_index : null,
        reliability_status: data.reliability_status || 'newbie',
        contribution: {
            contribution_score: Number(contribution.contribution_score || data.contribution_score || 0),
            bugs_count: Number(contribution.bugs_count || 0),
            ideas_count: Number(contribution.ideas_count || 0),
            play_reviews_count: Number(contribution.play_reviews_count || 0),
            five_screens_count: Number(contribution.five_screens_count || 0),
            text_reports_count: Number(contribution.text_reports_count || 0),
            video_reports_count: Number(contribution.video_reports_count || 0),
        },
        contribution_score: Number(contribution.contribution_score || data.contribution_score || 0),
        // Keep client-cached season snapshot across projects refresh (avoids widget text jump).
        contribution_season: previousSeason || null,
    };
}

async function _readJsonResponseSafely(response, requestLabel) {
    if (!response) return null;

    var bodyText = '';
    try {
        bodyText = await response.text();
    } catch (error) {
        console.error(String(requestLabel || 'API response') + ' body read failed:', error);
        return null;
    }

    if (!bodyText) {
        return null;
    }

    try {
        return JSON.parse(bodyText);
    } catch (error) {
        console.error(String(requestLabel || 'API response') + ' JSON parse failed:', error, bodyText.slice(0, 400));
        return null;
    }
}

async function _confirmProjectSyncPersistence(appId, expectedDay, expectedMessage) {
    var normalizedAppId = Number(appId || 0);
    var normalizedDay = Number(expectedDay || 0);
    var normalizedMessage = String(expectedMessage || '').trim();
    if (!normalizedAppId || !normalizedDay || !userId) {
        return null;
    }

    await new Promise(function(resolve) {
        setTimeout(resolve, SYNC_CONFIRMATION_DELAY_MS);
    });

    try {
        var proofPingReadRevision = window.ProofPing && typeof window.ProofPing.captureProjectRevision === 'function'
            ? window.ProofPing.captureProjectRevision() : undefined;
        var feedbackReadRevision = typeof _feedbackCommitRevision === 'number' ? _feedbackCommitRevision : undefined;
        var initQ = 'init_data=' + encodeURIComponent(getTelegramInitDataRaw());
        var response = await fetchWithRetry(API_BASE + '/projects/' + userId + '?' + initQ, { timeoutMs: 12000 }, 1);
        if (!response.ok) {
            throw new Error('HTTP ' + response.status);
        }

        var data = await _readJsonResponseSafely(response, 'Project sync confirmation');
        if (!data || typeof data !== 'object') {
            throw new Error('Invalid project sync confirmation payload');
        }

        var freshProjects = _mapProjectsFromApi(data, proofPingReadRevision, feedbackReadRevision);
        var freshStats = _mapStatsFromApi(data);
        var confirmedProject = freshProjects.find(function(project) {
            return Number(project.id) === normalizedAppId;
        });

        if (confirmedProject) {
            var confirmedDay = Number(confirmedProject.google_sync_day || 0);
            var confirmedMessage = String(confirmedProject.sync_message || '').trim();
            if (confirmedDay === normalizedDay && confirmedMessage === normalizedMessage) {
                myProjects = freshProjects;
                visibilityStats = freshStats;
                if (window.SmartTopBar) SmartTopBar.refresh();
                _projectsLoadedOnce = true;
                myProjectsLoadError = false;
                _lastFetchTimes.projects = Date.now();
                setProjectsCache({ projects: myProjects, visibilityStats: visibilityStats, ts: Date.now() });
                return confirmedProject;
            }
        }
    } catch (error) {
        console.error('Project sync confirmation check failed:', error);
    }

    return null;
}

function _markPostSyncRefreshCooldown() {
    var now = Date.now();
    _lastFetchTimes.projects = now;
    _lastFetchTimes.tests = now;
    _lastFetchTimes.offers = now;
    _lastFetchTimes.reliabilitySummary = now;
    _lastFetchTimes.reliabilityBreakdown = now;
}

async function _loadProjectsImpl(options) {
    var parametersRequestedAt = Date.now();
    var feedbackReadRevision = typeof _feedbackCommitRevision === 'number' ? _feedbackCommitRevision : undefined;
    var proofPingReadRevision = window.ProofPing && typeof window.ProofPing.captureProjectRevision === 'function'
        ? window.ProofPing.captureProjectRevision() : undefined;
    var shouldMarkBackgroundSync = !!(options && options.backgroundSync);
    var wasProjectsLoadedBeforeRequest = _projectsLoadedOnce;
    if (shouldMarkBackgroundSync) {
        beginBackgroundSync('projects');
    }
    _apiStart();
    try {
        var initQ = 'init_data=' + encodeURIComponent(getTelegramInitDataRaw());
        var response = await fetchWithRetry(API_BASE + '/projects/' + userId + '?' + initQ);
        if (!response.ok) throw new Error('HTTP ' + response.status);
        var data = await response.json();
        // The dashboard endpoint can return zero-valued placeholders when its
        // read fails. They must not replace a previously confirmed project list.
        if (data.stats_stale) throw new Error('projects_snapshot_stale');
        if (typeof data.is_community_member !== 'undefined') {
            window.isCommunityMember = !!data.is_community_member;
            if (window.ProofPing && typeof window.ProofPing.setCommunityMember === 'function') {
                window.ProofPing.setCommunityMember(window.isCommunityMember);
            }
        }
        var nextProjects = _mapProjectsFromApi(data, proofPingReadRevision, feedbackReadRevision);
        if (window.ProjectParameters) window.ProjectParameters.reconcile(nextProjects, parametersRequestedAt);
        var nextStats = _mapStatsFromApi(data);

        // Diff the project records so only the cards that actually changed get
        // a visual confirmation after the background reconcile.
        var previousProjects = Array.isArray(myProjects) ? myProjects : [];
        var changedProjectIds = _changedProjectIds(previousProjects, nextProjects);
        var projectsChanged = changedProjectIds.length > 0;
        var statsChanged = JSON.stringify(visibilityStats) !== JSON.stringify(nextStats);

        if (projectsChanged || !wasProjectsLoadedBeforeRequest) myProjects = nextProjects;
        else if (window.LiveProjectWorkspace && window.LiveProjectMetrics) {
            nextProjects.forEach(function(project) {
                if (project.phase === 'live' && project.live_metrics) {
                    window.LiveProjectMetrics.receiveSnapshot(_projectSnapshotId(project), project.live_metrics);
                }
            });
        }

        if (projectsChanged || statsChanged || !wasProjectsLoadedBeforeRequest) {
            visibilityStats = nextStats;
            if(window.SmartTopBar)SmartTopBar.refresh();
            if (projectsChanged && typeof renderMutualFeed === 'function') renderMutualFeed(true);
            myProjectsLoadError = false;
            var needsProjectRender = projectsChanged || !wasProjectsLoadedBeforeRequest || !window.SmartTopBar;
            if (needsProjectRender) markProjectsViewDirty();
            if (projectsChanged) {
                var changedProjectIdSet = new Set(changedProjectIds.map(Number));
                _refreshProjectActivityData(nextProjects.filter(function(project) {
                    return changedProjectIdSet.has(_projectSnapshotId(project));
                }), false);
            }
            if (needsProjectRender && isTabCurrentlyActive('projects')) {
                renderProjects(true);
            }
            if (typeof window.renderTests === 'function' && Array.isArray(myTests) && myTests.length) {
                markTestsViewDirty();
                window.renderTests();
            }
        }
        if (typeof window.updateOwnerAccessIssueBanner === 'function') {
            window.updateOwnerAccessIssueBanner();
        }

        // Update cache
        setProjectsCache({ projects: myProjects, visibilityStats: visibilityStats, is_community_member: window.isCommunityMember, ts: Date.now() });
        _projectsLoadedOnce = true;
        _lastFetchTimes.projects = Date.now();
        myProjectsLoadError = false;

    } catch (error) {
        console.error('Error loading projects:', error);
        myProjectsLoadError = true;
        if (_projectsLoadedOnce && myProjects.length > 0) {
            _showNonCriticalLoaderToast(getApiErrorMessage(error && error.message, 'networkError'), 'projects');
        } else {
            showRetry('projects-list', 'loadProjects()');
        }
    } finally {
        _apiEnd();
        if (shouldMarkBackgroundSync) {
            endBackgroundSync('projects');
        }
    }
}

function getProjectVisibilityMode(project) {
    var explicitMode = String(project && project.visibility_mode || '').trim().toLowerCase();
    if (explicitMode === 'full_isolation') {
        return 'isolated';
    }
    if (explicitMode === 'hidden_from_showcase') {
        return 'hidden_manual';
    }
    if (explicitMode === 'visible') {
        return 'public';
    }
    if (explicitMode === 'isolated' || explicitMode === 'hidden_manual' || explicitMode === 'public') {
        return explicitMode;
    }
    if (project && project.is_visible === false && project.is_accepting_new_testers === false) {
        return 'isolated';
    }
    if (project && project.is_visible === false) {
        return 'hidden_manual';
    }
    return 'public';
}

function _applyProjectVisibilityMode(project, nextMode) {
    if (!project) return 'public';
    var normalizedMode = String(nextMode || '').trim().toLowerCase();
    if (normalizedMode !== 'isolated' && normalizedMode !== 'hidden_manual') {
        normalizedMode = 'public';
    }
    project.visibility_mode = normalizedMode;
    project.is_visible = normalizedMode === 'public';
    project.is_accepting_new_testers = normalizedMode !== 'isolated';
    return normalizedMode;
}

function _snapshotProjectVisibility(project) {
    return {
        is_visible: !!(project && project.is_visible),
        is_accepting_new_testers: !(project && project.is_accepting_new_testers === false),
        visibility_mode: getProjectVisibilityMode(project),
    };
}

function _restoreProjectVisibility(project, snapshot) {
    if (!project || !snapshot) return;
    project.is_visible = !!snapshot.is_visible;
    project.is_accepting_new_testers = snapshot.is_accepting_new_testers !== false;
    project.visibility_mode = String(snapshot.visibility_mode || '').trim().toLowerCase() || getProjectVisibilityMode(project);
}

async function setProjectVisibilityMode(appId, nextMode) {
    const project = myProjects.find(function(item) { return Number(item.id) === Number(appId); });
    if (!project) return null;

    const previousState = _snapshotProjectVisibility(project);
    const normalizedMode = _applyProjectVisibilityMode(project, nextMode);
    _syncProjectsUiAfterOptimisticChange();

    try {
        const response = await fetch(`${API_BASE}/projects/${appId}/toggle_visibility`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                owner_id: userId,
                visibility_mode: normalizedMode,
                init_data: (typeof getTelegramInitDataRaw === 'function') ? getTelegramInitDataRaw() : ((tg && tg.initData) || ''),
            })
        });
        const result = await _readJsonResponseSafely(response, 'Project visibility update');
        if (!response.ok || !result || result.status !== 'success') {
            throw new Error(getApiErrorMessage(result, 'visibilityUpdateError'));
        }
        _applyProjectVisibilityMode(project, result.visibility_mode || normalizedMode);
        if (typeof result.is_visible !== 'undefined') {
            project.is_visible = result.is_visible !== false;
        }
        if (typeof result.is_accepting_new_testers !== 'undefined') {
            project.is_accepting_new_testers = result.is_accepting_new_testers !== false;
        }
        if (tg.HapticFeedback) tg.HapticFeedback.selectionChanged();
        _syncProjectsUiAfterOptimisticChange();
        loadProjects(true).catch(function() {});
        return result;
    } catch (error) {
        console.error('Set project visibility mode error:', error);
        _restoreProjectVisibility(project, previousState);
        _syncProjectsUiAfterOptimisticChange();
        showToast(error && error.message && error.message !== '[object Object]' ? error.message : t.visibilityUpdateError);
        return null;
    }
}

async function toggleVisibility(appId, isVisible) {
    return setProjectVisibilityMode(appId, isVisible ? 'public' : 'hidden_manual');
}

async function saveProjectSync() {
    if (!_syncProjectId) return;
    var syncProjectId = Number(_syncProjectId);
    var actionKey = 'project_sync_' + syncProjectId;
    if (_pendingActions.has(actionKey)) return;

    // Read from new PPC form elements (with fallbacks to old IDs for legacy safety)
    var sliderEl = document.getElementById('ppc-slider');
    var messageInputEl = document.getElementById('ppc-message-input') || document.getElementById('sync-message-input');
    var tipEl = document.getElementById('ppc-tip-value');
    var saveBtn = document.getElementById('ppc-submit-btn') || document.getElementById('sync-save-btn');

    if (!sliderEl || !messageInputEl) {
        // Fallback: old sync-day-input path
        var dayInputLegacy = document.getElementById('sync-day-input');
        if (!dayInputLegacy) return;
        var dayLegacy = Number(dayInputLegacy.value);
        if (!Number.isInteger(dayLegacy) || dayLegacy < 1) {
            showToast(t.syncDayInvalid);
            return;
        }
    }

    var day = sliderEl ? Number(sliderEl.value) : 0;
    var message = String(messageInputEl ? messageInputEl.value || '' : '').trim();
    var tipAmount = tipEl ? Math.max(0, Number(tipEl.textContent) || 0) : 0;

    if (!Number.isInteger(day) || day < 1) {
        showToast(t.syncDayInvalid);
        return;
    }

    // Calculate protection_cost to include in the payload
    var platformDay = sliderEl ? Number(sliderEl.getAttribute('data-platform-day') || 0) : day;
    var alreadyPaid = sliderEl ? Number(sliderEl.getAttribute('data-already-paid') || 0) : 0;
    var gap = Math.max(0, platformDay - day);
    var protectionCost = 0;
    if (typeof _calcProtectionCost === 'function') {
        protectionCost = _calcProtectionCost(gap, alreadyPaid);
    }

    var localProjectForConfirm = (myProjects || []).find(function(item) {
        return Number(item.id) === Number(syncProjectId);
    }) || null;
    var currentGoogleDayForConfirm = localProjectForConfirm ? Number(localProjectForConfirm.google_sync_day || 0) : 0;
    var isTopupPreview = (day === currentGoogleDayForConfirm && tipAmount > 0 && protectionCost === 0);
    if (!isTopupPreview && platformDay > 0 && day > platformDay) {
        var aheadConfirmMsg = (typeof window.t === 'function')
            ? window.t('ppcAheadConfirmText', { day: day, platform_day: platformDay }, lang)
            : 'Вы указали день больше возраста проекта на платформе — проект завершится раньше срока. Продолжить?';
        var aheadConfirmed = await new Promise(function(resolve) {
            if (typeof tg !== 'undefined' && tg && tg.showConfirm) {
                tg.showConfirm(aheadConfirmMsg, function(ok) { resolve(Boolean(ok)); });
            } else {
                resolve(confirm(aheadConfirmMsg));
            }
        });
        if (!aheadConfirmed) return;
    }

    _pendingActions.add(actionKey);
    var saveLabel = saveBtn ? saveBtn.textContent : '';
    if (saveBtn) paintProjectSyncButton(saveBtn, true, saveLabel);

    try {
        var localProjectBeforeSync = (myProjects || []).find(function(item) {
            return Number(item.id) === Number(syncProjectId);
        }) || null;
        var localTestBeforeSync = (myTests || []).find(function(item) {
            return Number(item.id) === Number(syncProjectId);
        }) || null;
        var currentGoogleDay = localProjectBeforeSync ? Number(localProjectBeforeSync.google_sync_day || 0) : 0;
        var isTopup = (day === currentGoogleDay && tipAmount > 0 && protectionCost === 0);
        var response = null;
        var data = null;
        var requestError = null;
        try {
            if (isTopup) {
                response = await fetch(`${API_BASE}/projects/${syncProjectId}/topup`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        owner_id: Number(userId),
                        tip_amount: tipAmount,
                        init_data: (typeof getTelegramInitDataRaw === 'function') ? getTelegramInitDataRaw() : ((tg && tg.initData) || ''),
                    })
                });
            } else {
                response = await fetch(`${API_BASE}/projects/${syncProjectId}/sync`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        owner_id: Number(userId),
                        google_sync_day: day,
                        sync_message: message,
                        protection_cost: protectionCost,
                        tip_amount: tipAmount,
                        init_data: (typeof getTelegramInitDataRaw === 'function') ? getTelegramInitDataRaw() : ((tg && tg.initData) || ''),
                    })
                });
            }
        } catch (error) {
            requestError = error;
        }

        if (response) {
            data = await _readJsonResponseSafely(response, isTopup ? 'Project topup' : 'Project sync');
        }

        var confirmedProject = null;
        if (requestError || !response || !response.ok || !data || data.status !== 'success') {
            if (isTopup) {
                if (data && typeof data === 'object' && data.status && data.status !== 'success') {
                    handleApiError(getBackendErrorCode(data), data.details || {});
                } else if (requestError) {
                    console.error('Project topup request error:', requestError);
                    showToast(getApiErrorMessage(requestError && requestError.message, 'networkError'));
                } else if (response && !response.ok) {
                    showToast(getApiErrorMessage(data, 'loadError'));
                } else {
                    showToast(getApiErrorMessage(null, 'networkError'));
                }
                return;
            }

            confirmedProject = await _confirmProjectSyncPersistence(syncProjectId, day, message);
            if (!confirmedProject) {
                if (data && typeof data === 'object' && data.status && data.status !== 'success') {
                    handleApiError(getBackendErrorCode(data), data.details || {});
                } else if (requestError) {
                    console.error('Project sync request error:', requestError);
                    showToast(getApiErrorMessage(requestError && requestError.message, 'networkError'));
                } else if (response && !response.ok) {
                    showToast(getApiErrorMessage(data, 'loadError'));
                } else {
                    showToast(getApiErrorMessage(null, 'networkError'));
                }
                return;
            }

            data = {
                status: 'success',
                google_sync_day: confirmedProject.google_sync_day,
                sync_message: confirmedProject.sync_message,
                last_sync_date: confirmedProject.last_sync_date,
                sync_notification_sent: !!confirmedProject.sync_notification_sent,
                resumed_from_pending: false,
            };
        }

        var today = getLocalDate();
        var resolvedSyncDay = confirmedProject ? Number(confirmedProject.google_sync_day || day) : day;
        var resolvedSyncMessage = confirmedProject ? String(confirmedProject.sync_message || '') : message;
        var resolvedLastSyncDate = confirmedProject
            ? (confirmedProject.last_sync_date || today)
            : (data.last_sync_date || today);
        var resolvedSyncNotificationSent = confirmedProject
            ? !!confirmedProject.sync_notification_sent
            : (data.sync_notification_sent !== false);
        var resumedFromPending = !!(data && data.resumed_from_pending);
        if (!resumedFromPending && confirmedProject) {
            var wasPendingBeforeSync = !!(
                (localProjectBeforeSync && localProjectBeforeSync.app_status === 'pending_completion')
                || (localTestBeforeSync && localTestBeforeSync.app_status === 'pending_completion')
            );
            resumedFromPending = wasPendingBeforeSync && String(confirmedProject.app_status || '') === 'active';
        }
        _startPostSyncToastSuppression();

        var totalCharged = isTopup ? tipAmount : (protectionCost + tipAmount);
        if (totalCharged > 0 && visibilityStats && typeof visibilityStats.balance_bust !== 'undefined') {
            visibilityStats.balance_bust = Math.max(0, visibilityStats.balance_bust - totalCharged);
        }

        _runBestEffortUiStep('Project sync local project update', function() {
            const project = (myProjects || []).find(function(item) {
                return Number(item.id) === Number(syncProjectId);
            });
            if (!project) return;
            if (!isTopup) {
                project.google_sync_day = resolvedSyncDay;
                project.sync_message = resolvedSyncMessage;
                project.last_sync_date = resolvedLastSyncDate;
                project.sync_notification_sent = resolvedSyncNotificationSent;
                if (resumedFromPending) {
                    project.status = 'active';
                    project.app_status = 'active';
                }
            }
            if (data && typeof data.protection_bust_pool !== 'undefined') {
                project.protection_bust_pool = Number(data.protection_bust_pool || 0);
            }
            if (data && typeof data.purchased_protection_days !== 'undefined') {
                project.purchased_protection_days = Number(data.purchased_protection_days || 0);
            }
        });

        _runBestEffortUiStep('Project sync local test update', function() {
            (myTests || []).forEach(function(test) {
                if (Number(test.id) !== Number(syncProjectId)) return;
                if (!isTopup) {
                    test.google_sync_day = resolvedSyncDay;
                    test.sync_message = resolvedSyncMessage;
                    test.last_sync_date = resolvedLastSyncDate;
                    test.sync_notification_sent = resolvedSyncNotificationSent;
                    if (resumedFromPending) {
                        test.app_status = 'active';
                        recomputeLocalTestState(test);
                    }
                }
                if (data && typeof data.protection_bust_pool !== 'undefined') {
                    test.protection_bust_pool = Number(data.protection_bust_pool || 0);
                }
                if (data && typeof data.purchased_protection_days !== 'undefined') {
                    test.purchased_protection_days = Number(data.purchased_protection_days || 0);
                }
            });
        });

        _runBestEffortUiStep('Project sync cache update', function() {
            setProjectsCache({ projects: myProjects, visibilityStats: visibilityStats, ts: Date.now() });
            persistTestsCacheSnapshot();
        });
        _markPostSyncRefreshCooldown();
        _runBestEffortUiStep('Project sync render projects', function() { renderProjects(true); });
        _runBestEffortUiStep('Project sync render tests', function() { renderTests(true); });
        _runBestEffortUiStep('Project sync refresh modals', function() { refreshOpenModals(); });

        if (tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
        showToast(isTopup ? (t.ppcTopupSuccessToast || 'Protection pool topped up successfully!') : t.syncSavedToast);
        loadProjects(true).catch(function() {});

        _runBestEffortUiStep('Project sync close view', function() {
            if (Number(_syncProjectId) !== syncProjectId) return;
            if (typeof closeProtectionCenter === 'function') {
                closeProtectionCenter();
            } else if (typeof closeSyncModal === 'function') {
                closeSyncModal();
            }
        });
    } finally {
        _pendingActions.delete(actionKey);
        if (Number(_syncProjectId) === syncProjectId && document.getElementById('ppc-submit-btn')) {
            _ppcUpdateCalculations();
        } else if (saveBtn && saveBtn.isConnected) {
            paintProjectSyncButton(saveBtn, false, saveLabel);
            saveBtn.disabled = false;
        }
    }
}

async function savePpcTopUp() {
    if (!_syncProjectId) return;
    var syncProjectId = Number(_syncProjectId);
    var actionKey = 'project_topup_' + syncProjectId;
    if (_pendingActions.has(actionKey)) return;

    var amountEl = document.getElementById('ppc-topup-amount');
    var submitBtn = document.getElementById('ppc-topup-submit-btn');
    if (!amountEl) return;

    var tipAmount = Math.max(0, Number(amountEl.textContent) || 0);
    if (tipAmount <= 0) return;

    _pendingActions.add(actionKey);
    if (submitBtn) submitBtn.disabled = true;

    try {
        var response = await fetch(API_BASE + '/projects/' + syncProjectId + '/topup', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                owner_id: Number(userId),
                tip_amount: tipAmount,
                init_data: (typeof getTelegramInitDataRaw === 'function') ? getTelegramInitDataRaw() : ((tg && tg.initData) || ''),
            })
        });

        var data = null;
        try { data = await response.json(); } catch(e) {}

        if (!response.ok || !data || data.status !== 'success') {
            if (data && data.status && data.status !== 'success') {
                handleApiError(getBackendErrorCode(data), data.details || {});
            } else {
                showToast(getApiErrorMessage(null, 'networkError'));
            }
            return;
        }

        // Debit balance locally
        if (visibilityStats && typeof visibilityStats.balance_bust !== 'undefined') {
            visibilityStats.balance_bust = Math.max(0, visibilityStats.balance_bust - tipAmount);
        }

        // Update protection_bust_pool in local project/test caches
        _runBestEffortUiStep('Topup local project update', function() {
            var project = (myProjects || []).find(function(item) { return Number(item.id) === syncProjectId; });
            if (project && typeof data.protection_bust_pool !== 'undefined') {
                project.protection_bust_pool = Number(data.protection_bust_pool || 0);
            }
        });
        _runBestEffortUiStep('Topup local test update', function() {
            (myTests || []).forEach(function(test) {
                if (Number(test.id) !== syncProjectId) return;
                if (typeof data.protection_bust_pool !== 'undefined') {
                    test.protection_bust_pool = Number(data.protection_bust_pool || 0);
                }
            });
        });
        _runBestEffortUiStep('Topup cache update', function() {
            setProjectsCache({ projects: myProjects, visibilityStats: visibilityStats, ts: Date.now() });
            persistTestsCacheSnapshot();
        });
        _runBestEffortUiStep('Topup render projects', function() { renderProjects(true); });
        _runBestEffortUiStep('Topup render tests', function() { renderTests(true); });
        _runBestEffortUiStep('Topup refresh modals', function() { refreshOpenModals(); });

        if (tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
        if (typeof closePpcTopUpModal === 'function') closePpcTopUpModal();
        showToast(t.ppcTopupSuccessToast || 'Protection pool topped up!');

        loadProjects(true).catch(function() {});
    } finally {
        _pendingActions.delete(actionKey);
        if (submitBtn) submitBtn.disabled = false;
    }
}

async function loadArchivedProjects(options) {
    var opts = options || {};
    var background = !!opts.background;
    var silent = !!opts.silent || background;
    var shouldMarkBackgroundSync = background || archivedProjects.length > 0;

    if (_archivedProjectsInFlight) return;

    if (background && !opts.force && (Date.now() - (_lastFetchTimes.archived || 0)) < ARCHIVED_FETCH_THROTTLE_MS) {
        return;
    }

    _archivedProjectsInFlight = true;
    try {
        if (shouldMarkBackgroundSync) {
            beginBackgroundSync('projects');
        }
        const initDataRaw = (typeof getTelegramInitDataRaw === 'function') ? getTelegramInitDataRaw() : ((tg && tg.initData) || '');
        const response = await fetch(`${API_BASE}/projects/${userId}/archived?init_data=${encodeURIComponent(initDataRaw)}`);
        if (!response.ok) return;
        const data = await response.json();
        var nextArchivedProjects = (data.archived || []).map(function(project) {
            return Object.assign({}, project, {
                target_lang: project.target_lang || 'ALL',
                run_iteration: Number(project.run_iteration || 1),
                feedback_new_count: project.feedback_new_count || 0,
                feedback_total_count: project.feedback_total_count || 0,
                archive_reason: project.archive_reason || null,
                blocked_at: project.blocked_at || null,
                blocked_by: project.blocked_by || null,
                is_blocked: !!(project.is_blocked || project.blocked_at),
            });
        });
        _lastFetchTimes.archived = Date.now();
        var archiveChanged = JSON.stringify(archivedProjects) !== JSON.stringify(nextArchivedProjects);
        if (archiveChanged || !_archivedProjectsLoadedOnce) {
            archivedProjects = nextArchivedProjects;
            _archivedProjectsLoadedOnce = true;
            markArchivedProjectsViewDirty();
            if (typeof markProjectsViewDirty === 'function') markProjectsViewDirty();
            if (isTabCurrentlyActive('projects')) {
                renderArchivedProjects();
                // Moderation projects are received through the archive endpoint.
                if (typeof renderProjects === 'function') renderProjects(true);
            }
        }
    } catch (error) {
        console.error('Archive load error:', error);
        if (!silent) {
            showToast(getApiErrorMessage(error && error.message, 'networkError'));
        }
    } finally {
        _archivedProjectsInFlight = false;
        if (shouldMarkBackgroundSync) {
            endBackgroundSync('projects');
        }
    }
}

async function confirmHardDelete(appId, appName) {
    const confirmed = await new Promise(resolve => {
        const message = t.archiveConfirmDelete.replace('{name}', appName);
        if (tg.showConfirm) {
            tg.showConfirm(message, ok => resolve(ok));
        } else {
            resolve(confirm(message));
        }
    });
    if (!confirmed) return;
    try {
        const response = await fetch(`${API_BASE}/projects/${appId}/permanent`, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                init_data: (typeof getTelegramInitDataRaw === 'function') ? getTelegramInitDataRaw() : ((tg && tg.initData) || ''),
            }),
        });
        const data = await response.json();
        if (data.status === 'success') {
            if (tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
            archivedProjects = archivedProjects.filter(project => project.app_id !== appId);
            renderArchivedProjects();
        } else {
            showToast(getApiErrorMessage(data, 'hardDeleteError'));
        }
    } catch (error) {
        showToast(getApiErrorMessage(error && error.message, 'networkError'));
    }
}

async function confirmDeleteProject() {
    if (!projectToDelete) return;

    const id = projectToDelete;
    if (!window._projectDeleteInFlight) window._projectDeleteInFlight = {};
    if (window._projectDeleteInFlight[id]) return;

    const messageEl = document.getElementById('delete-message');
    const message = messageEl ? messageEl.value.trim() : '';
    const overtimeSelectedInput = document.querySelector('input[name="delete-overtime-tester"]:checked');
    const selectedOvertimeTester = overtimeSelectedInput ? overtimeSelectedInput.value : '';
    const deletedProject = myProjects.find(function(p) { return p.id === id; });
    const card = document.getElementById('project-card-' + id);

    window._projectDeleteInFlight[id] = true;

    // Save snapshot before optimistic update for safe rollback on failure
    const previousMyProjects = myProjects ? myProjects.slice() : [];
    const previousArchivedProjects = archivedProjects ? archivedProjects.slice() : [];

    // Instant UX: close modal and fade the card out before the server responds
    closeDeleteModal();
    if (card) {
        card.classList.add('removing');
    }

    if (deletedProject) {
        myProjects = myProjects.filter(function(p) { return p.id !== id; });
        archivedProjects.unshift({
            app_id: deletedProject.id,
            name: deletedProject.name,
            package_name: deletedProject.package,
            icon_url: deletedProject.icon_url,
            target_lang: deletedProject.target_lang || 'ALL',
            feedback_new_count: deletedProject.feedback_new_count || 0,
            feedback_total_count: deletedProject.feedback_total_count || 0,
            archive_reason: null,
        });
        if (typeof persistProjectsCacheSnapshot === 'function') {
            persistProjectsCacheSnapshot();
        }
        if (window.ProjectToday && typeof window.ProjectToday.invalidate === 'function') {
            window.ProjectToday.invalidate(id);
        }
    }

    const applyOptimisticRender = function() {
        if (typeof renderProjects === 'function') renderProjects();
        if (typeof renderArchivedProjects === 'function') renderArchivedProjects();
    };
    if (card) {
        setTimeout(applyOptimisticRender, 400);
    } else {
        applyOptimisticRender();
    }

    const refreshListsAfterError = function() {
        myProjects = previousMyProjects;
        archivedProjects = previousArchivedProjects;
        if (typeof persistProjectsCacheSnapshot === 'function') {
            persistProjectsCacheSnapshot();
        }
        applyOptimisticRender();
        if (typeof loadProjects === 'function') {
            loadProjects(false, true).catch(function() {});
        }
        if (typeof loadArchivedProjects === 'function') {
            loadArchivedProjects({ background: true, silent: true, force: true }).catch(function() {});
        }
    };

    try {
        const response = await fetch(`${API_BASE}/projects/${id}/delete`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                message,
                overtime_reward_user_id: selectedOvertimeTester ? Number(selectedOvertimeTester) : null,
                init_data: (typeof getTelegramInitDataRaw === 'function') ? getTelegramInitDataRaw() : ((tg && tg.initData) || ''),
            })
        });
        let result = null;
        try {
            result = await response.json();
        } catch (parseErr) {
            result = null;
        }
        if (response.ok && result && result.status === 'success') {
            if (tg && tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');

            // Immediately remove from the active list so the card vanishes right
            // away without waiting for the server round-trip.
            myProjects = myProjects.filter(function(p) { return p.id !== id; });
            renderProjects(true);

            closeDeleteModal();

            // Quiet background refresh for accurate archive metadata (force bypasses throttle)
            if (typeof loadProjects === 'function') {
                loadProjects(true, true).catch(function() {});
            }
            if (typeof loadArchivedProjects === 'function') {
                loadArchivedProjects({ background: true, silent: true, force: true }).catch(function() {});
            }
        } else {
            handleApiError(getBackendErrorCode(result), result && result.details ? result.details : {});
            refreshListsAfterError();
        }
    } catch (error) {
        console.error('Delete project error:', error);
        const errorMessage = getApiErrorMessage(error && error.message, 'deleteProjectError');
        if (typeof showToast === 'function') showToast(errorMessage);
        else if (tg && tg.showAlert) tg.showAlert(errorMessage);
        else alert(errorMessage);
        refreshListsAfterError();
    } finally {
        delete window._projectDeleteInFlight[id];
    }
}

function _saveProjectAlert(message) {
    if (tg.showAlert) tg.showAlert(message);
    else alert(message);
}

async function _resolveTesterEmailForSave(inputId, required) {
    var input = document.getElementById(inputId);
    var value = input ? String(input.value || '').trim() : '';
    if (!required) return { ok: true, email: null };
    if (!value) return { ok: false, code: 'required' };
    if (typeof isValidEmail === 'function' && !isValidEmail(value)) return { ok: false, code: 'invalid' };
    if (typeof commitTesterEmail !== 'function') return { ok: true, email: value };
    var committed = await commitTesterEmail(value);
    if (committed && committed.declined) {
        var kept = String(committed.email || '').trim();
        if (input) input.value = kept;
        if (typeof _updateEditTesterEmailValidIcon === 'function' && inputId === 'edit-app-tester-email') {
            _updateEditTesterEmailValidIcon();
        }
        if (typeof _updateTesterEmailValidIcon === 'function' && inputId === 'app-tester-email') {
            _updateTesterEmailValidIcon();
        }
        return { ok: true, email: kept };
    }
    if (!committed || !committed.ok) {
        return {
            ok: false,
            code: 'save',
            message: String(committed && committed.message || '').trim(),
        };
    }
    var savedEmail = String(committed.email || value).trim();
    if (input) input.value = savedEmail;
    return { ok: true, email: savedEmail };
}

async function _persistEditEmailPreference(enabled) {
    if (typeof saveEmailProjectsPreference !== 'function') return { ok: true };
    var preference = await saveEmailProjectsPreference(!!enabled);
    if (preference && preference.ok && window.App) {
        window.App.emailProjectsEnabled = !!enabled;
    }
    return preference || { ok: false };
}

async function saveProject() {
    _clearProjectPackageError();
    _clearAddFieldErrors();

    const nameInput = document.getElementById('app-name').value.trim();
    let packageInput = document.getElementById('app-package').value.trim();
    const iconInput = document.getElementById('app-icon').value.trim();
    const instructionsInput = document.getElementById('app-instructions').value.trim();
    const targetLang = (document.getElementById('app-target-lang').value || 'ALL').toUpperCase();
    const requestReviews = !!(document.getElementById('app-request-reviews') && document.getElementById('app-request-reviews').checked);

    const emailMode = !!(window.addProjectFlow && window.addProjectFlow.emailMode);
    const isStandard = document.getElementById('seg-standard').classList.contains('active');
    const acceptsBox = document.getElementById('app-accepts-email-testers');
    const acceptsEmailTesters = !!(acceptsBox && acceptsBox.checked);
    let testerEmailInput = (document.getElementById('app-tester-email').value || '').trim();

    // ── Stage 1: valid Google Play link (name is optional) ──
    if (!packageInput.includes('play.google.com/store/apps/details?id=')) {
        _markAddFieldError(document.getElementById('app-package'));
        _showProjectPackageError('invalidPlayLink');
        _focusAddError(document.getElementById('app-package'));
        return;
    }

    // Derive the package id early so it can serve as a name fallback (item 6).
    let packageIdForName = packageInput;
    try {
        if (packageInput.includes('play.google.com')) {
            const parsedId = new URL(packageInput).searchParams.get('id');
            if (parsedId) packageIdForName = parsedId;
        }
    } catch (e) { /* noop */ }

    let finalName = nameInput;
    if (!finalName) {
        const nameEl = document.getElementById('app-name');
        const hintEl = document.getElementById('app-name-hint');
        if (!(window.addProjectFlow && window.addProjectFlow.namePromptShown)) {
            // First save attempt without a name: focus the field and ask to confirm the fallback.
            if (window.addProjectFlow) window.addProjectFlow.namePromptShown = true;
            if (hintEl) {
                hintEl.textContent = window.t('appNameOptionalHint', { package: packageIdForName }, lang);
                hintEl.style.display = '';
            }
            _focusAddError(nameEl);
            return;
        }
        // Acknowledged: fall back to the package id as the project name.
        finalName = packageIdForName;
    }
    if (finalName.length > 30) {
        _markAddFieldError(document.getElementById('app-name'));
        _saveProjectAlert(t.appNameTooLong);
        _focusAddError(document.getElementById('app-name'));
        return;
    }

    // ── Stage 2: access setup ──
    let groupUrl = null;
    if (emailMode) {
        groupUrl = null;
    } else if (isStandard) {
        if (!isAddChecklistComplete()) {
            _markChecklistErrors();
            _saveProjectAlert(window.t('completeChecklistError', {}, lang));
            _focusAddError(document.querySelector('#setup-checklist .field-error') || document.getElementById('setup-checklist'));
            return;
        }
        groupUrl = window.DEFAULT_GOOGLE_GROUP_URL || 'https://groups.google.com/g/google-play-dev-test';
    } else {
        const customUrl = (document.getElementById('app-group').value || '').trim();
        if (!customUrl) {
            _markAddFieldError(document.getElementById('app-group'));
            _saveProjectAlert(window.t('customGroupRequired', {}, lang));
            _focusAddError(document.getElementById('app-group'));
            return;
        }
        if (!isValidGoogleGroupUrl(customUrl)) {
            _markAddFieldError(document.getElementById('app-group'));
            handleApiError('invalid_google_group_url');
            _focusAddError(document.getElementById('app-group'));
            return;
        }
        groupUrl = customUrl;
    }

    // ── Stage 3: optional tester email ──
    var resolvedAddEmail = await _resolveTesterEmailForSave('app-tester-email', acceptsEmailTesters);
    if (!resolvedAddEmail.ok) {
        _markAddFieldError(document.getElementById('app-tester-email'));
        if (resolvedAddEmail.code === 'invalid') {
            _saveProjectAlert(window.t('invalidEmail', {}, lang));
        } else if (resolvedAddEmail.code === 'save') {
            _saveProjectAlert(resolvedAddEmail.message || window.t('emailSaveFailed', {}, lang));
        } else {
            _saveProjectAlert(window.t('testerEmailRequired', {}, lang));
        }
        _focusAddError(document.getElementById('app-tester-email'));
        return;
    }
    testerEmailInput = resolvedAddEmail.email || '';

    const pricingPayload = buildProjectPricingPayload('add');
    if (!pricingPayload) return;

    try {
        if (packageInput.includes('play.google.com')) {
            const url = new URL(packageInput);
            const idParam = url.searchParams.get('id');
            if (idParam) packageInput = idParam;
        }
    } catch (error) {
        console.error('Play URL parse error:', error);
    }

    // Item 8: keep the client-side email state in sync so the Mass Invite gate
    // does not re-prompt for an email the user just saved during project creation.
    if (acceptsEmailTesters && testerEmailInput) {
        try {
            window.App.userEmail = testerEmailInput;
            if (window.App && window.App.state) window.App.state._userEmail = testerEmailInput;
        } catch (e) { /* noop */ }
    }

    const minAndroidVersion = (typeof normalizeMinAndroidVersion === 'function')
        ? normalizeMinAndroidVersion((document.getElementById('app-min-android-version') || {}).value)
        : (parseInt((document.getElementById('app-min-android-version') || {}).value, 10) || 0);

    await doSaveProject({
        owner_id: userId,
        name: finalName,
        package_name: packageInput,
        icon_url: iconInput || null,
        google_group_url: groupUrl,
        instructions: instructionsInput || null,
        target_lang: targetLang,
        request_reviews: requestReviews,
        test_mode: emailMode ? 'email_list' : 'google_group',
        is_setup_completed: (emailMode || (groupUrl && groupUrl !== 'https://groups.google.com/g/google-play-dev-test')) ? true : false,
        accepts_email_testers: acceptsEmailTesters,
        tester_email: acceptsEmailTesters ? testerEmailInput : null,
        min_android_version: minAndroidVersion,
        ...(window.PaidAppSetup ? PaidAppSetup.payload('add') : { app_type: 'free' }),
        ...pricingPayload
    });
}

function _focusAddError(el) {
    if (!el) return;
    try {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (e) { /* noop */ }
    setTimeout(function () {
        try { if (typeof el.focus === 'function') el.focus({ preventScroll: true }); } catch (e2) { /* noop */ }
    }, 250);
}

async function confirmEmailWarning() {
    document.getElementById('email-warning-modal').classList.remove('active');
    if (pendingProjectData) {
        await doSaveProject(pendingProjectData);
        pendingProjectData = null;
    }
}

async function _confirmProjectCreationPersistence(projectData) {
    var normalizedPackage = String(projectData && projectData.package_name || '').trim();
    if (!userId || !normalizedPackage) return null;

    try {
        var initQ = 'init_data=' + encodeURIComponent(getTelegramInitDataRaw());
        var response = await fetchWithRetry(`${API_BASE}/projects/${userId}?${initQ}`, {
            timeoutMs: 10000
        }, 1);
        if (!response.ok) return null;
        var payload = await response.json();
        var projects = Array.isArray(payload && payload.projects) ? payload.projects : [];
        return projects.find(function(project) {
            return String(project && project.package_name || '').trim() === normalizedPackage;
        }) || null;
    } catch (error) {
        console.warn('Project create persistence check failed:', error);
        return null;
    }
}

async function doSaveProject(projectData) {
    const saveBtn = document.getElementById('t-save');
    const originalText = saveBtn.innerText;
    saveBtn.innerText = '...';
    saveBtn.disabled = true;
    _clearProjectPackageError();
    try {
        var leadInviterId = _getLeadInviteInviterId();
        var response = null;
        var result = null;
        var requestError = null;
        var requestBody = Object.assign({}, projectData, {
            lead_inviter_id: leadInviterId > 0 ? leadInviterId : null,
            init_data: tg.initData || '',
        });

        try {
            response = await fetch(`${API_BASE}/projects`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(requestBody)
            });
        } catch (error) {
            requestError = error;
        }

        if (response) {
            result = await _readJsonResponseSafely(response, 'Project create');
            if (getBackendErrorCode(result) === 'username_required') {
                showNoUsernameOverlay();
                return;
            }
        }

        if (requestError || !response || !response.ok || !result || result.status !== 'success') {
            var confirmedProject = await _confirmProjectCreationPersistence(projectData);
            if (confirmedProject) {
                result = {
                    status: 'success',
                    app_id: Number(confirmedProject.app_id || confirmedProject.id || 0),
                };
            }
        }

        if (result && result.status === 'success') {
            if (tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
            if (leadInviterId > 0) {
                _clearStartappQueryParam();
            }
            _clearProjectPackageError();
            closeModal();
            loadProjects();
        } else {
            var backendCode = getBackendErrorCode(result);
            if (backendCode === 'external_tracking_merge_required') {
                var externalCount = Number(result && result.details && result.details.external_testers_count || 0);
                var mergeMessage = window.t('externalMergeProjectConfirm', {
                    count: externalCount,
                    package_name: String(projectData && projectData.package_name || ''),
                }, lang);
                var confirmed = await new Promise(function(resolve) {
                    if (tg.showConfirm) {
                        tg.showConfirm(mergeMessage, function(ok) { resolve(!!ok); });
                    } else {
                        resolve(window.confirm(mergeMessage));
                    }
                });
                if (confirmed) {
                    await doSaveProject(Object.assign({}, projectData, { allow_external_merge: true }));
                }
                return;
            }
            if (_handleProjectCreateConflict(backendCode, result && result.details)) {
                return;
            }
            handleApiError(backendCode, result && result.details ? result.details : {});
        }
    } catch (error) {
        console.error('Save project error:', error);
        handleApiError('network_error');
    } finally {
        saveBtn.innerText = originalText;
        saveBtn.disabled = false;
    }
}

async function saveProjectEdit() {
    if (!projectToEdit) return;
    if ((typeof window.isEditModalRestartMode === 'function' && window.isEditModalRestartMode()) ||
        (typeof window.getEditModalRetestContext === 'function' && window.getEditModalRetestContext())) {
        return confirmRestartFromSettings();
    }
    const name = document.getElementById('edit-name').value.trim();
    const instructions = document.getElementById('edit-description').value.trim();
    const iconUrl = document.getElementById('edit-icon').value.trim();
    const accessPayload = (window.AccessSetupManager && typeof window.AccessSetupManager.getEditPayload === 'function')
        ? window.AccessSetupManager.getEditPayload()
        : null;
    const accessMode = accessPayload ? String(accessPayload.mode || '') : '';
    const fallbackEditEmailMode = !!(window.editProjectFlow && window.editProjectFlow.emailMode);
    const fallbackGroupUrl = fallbackEditEmailMode ? '' : document.getElementById('edit-group').value.trim();
    const editEmailMode = accessPayload ? (String(accessPayload.test_mode || '') === 'email_list') : fallbackEditEmailMode;
    const googleGroupUrl = accessPayload
        ? String(accessPayload.google_group_url || '').trim()
        : fallbackGroupUrl;
    const targetLang = (document.getElementById('edit-target-lang').value || 'ALL').toUpperCase();
    const requestReviews = !!(document.getElementById('edit-request-reviews') && document.getElementById('edit-request-reviews').checked);
    const pricingPayload = buildProjectPricingPayload('edit');
    if (!pricingPayload) return;

    if (!name) {
        if (tg.showAlert) tg.showAlert(t.fillFields);
        else alert(t.fillFields);
        return;
    }

    if (window.PaidAppSetup && !PaidAppSetup.licenseReady('edit')) {
        _saveProjectAlert(window.t('completeChecklistError', {}, lang));
        return;
    }
    if (accessPayload && !accessPayload.canSave) {
        _saveProjectAlert(window.t('completeChecklistError', {}, lang));
        if (typeof window.updateEditSaveButtonState === 'function') {
            window.updateEditSaveButtonState();
        }
        return;
    }

    const acceptsBox = document.getElementById('edit-app-accepts-email-testers');
    const acceptsEmailTesters = !!(acceptsBox && acceptsBox.checked);
    var resolvedEditEmail = await _resolveTesterEmailForSave('edit-app-tester-email', acceptsEmailTesters);
    if (!resolvedEditEmail.ok) {
        if (resolvedEditEmail.code === 'invalid') {
            _saveProjectAlert(window.t('invalidEmail', {}, lang));
        } else if (resolvedEditEmail.code === 'save') {
            _saveProjectAlert(resolvedEditEmail.message || window.t('emailSaveFailed', {}, lang));
        } else {
            _saveProjectAlert(window.t('testerEmailRequired', {}, lang));
        }
        var editEmailInput = document.getElementById('edit-app-tester-email');
        if (editEmailInput && typeof editEmailInput.focus === 'function') {
            try { editEmailInput.focus(); } catch (e) {}
        }
        return;
    }
    const testerEmailInput = resolvedEditEmail.email || '';
    var preferenceResult = await _persistEditEmailPreference(acceptsEmailTesters);
    if (acceptsEmailTesters && preferenceResult && !preferenceResult.ok && preferenceResult.code !== 'schema_not_ready') {
        _saveProjectAlert(window.t('emailSaveFailed', {}, lang));
        return;
    }

    if (accessMode === 'custom_group' && !googleGroupUrl) {
        _saveProjectAlert(window.t('customGroupRequired', {}, lang));
        return;
    }

    if (!editEmailMode && googleGroupUrl && !isValidGoogleGroupUrl(googleGroupUrl)) {
        handleApiError('invalid_google_group_url');
        return;
    }

    const resolvedGoogleGroupUrl = editEmailMode
        ? null
        : (accessMode === 'custom_group'
            ? googleGroupUrl
            : (window.DEFAULT_GOOGLE_GROUP_URL || googleGroupUrl));

    if (acceptsEmailTesters && testerEmailInput) {
        try {
            window.App.userEmail = testerEmailInput;
            if (window.App && window.App.state) window.App.state._userEmail = testerEmailInput;
        } catch (e) { /* noop */ }
    }

    const editBtn = document.getElementById('t-editSave');
    const originalText = editBtn.innerText;
    editBtn.innerText = '...';
    editBtn.disabled = true;

    const project = (myProjects || []).find(item => Number(item.id) === Number(projectToEdit));
    let isSetupCompleted = project ? !!project.is_setup_completed : false;
    if (window.AccessSetupManager) {
        var flow = window.AccessSetupManager.getEditFlow();
        if (flow.uiMode === 'edit') {
            if (flow.mode === 'email_list' || flow.mode === 'custom_group') {
                isSetupCompleted = true;
            } else if (flow.mode === 'standard_group') {
                isSetupCompleted = window.AccessSetupManager.isChecklistComplete();
            }
        }
    }

    const minAndroidVersion = (typeof normalizeMinAndroidVersion === 'function')
        ? normalizeMinAndroidVersion((document.getElementById('edit-min-android-version') || {}).value)
        : (parseInt((document.getElementById('edit-min-android-version') || {}).value, 10) || 0);

    try {
        const response = await fetch(`${API_BASE}/projects/${projectToEdit}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name,
                instructions: instructions || null,
                icon_url: iconUrl || null,
                google_group_url: resolvedGoogleGroupUrl,
                test_mode: editEmailMode ? 'email_list' : 'google_group',
                target_lang: targetLang,
                request_reviews: requestReviews,
                accepts_email_testers: acceptsEmailTesters,
                tester_email: acceptsEmailTesters ? testerEmailInput : null,
                min_android_version: minAndroidVersion,
                is_setup_completed: isSetupCompleted,
                ...(window.PaidAppSetup ? PaidAppSetup.payload('edit') : {}),
                init_data: (typeof getTelegramInitDataRaw === 'function') ? getTelegramInitDataRaw() : ((tg && tg.initData) || ''),
                ...pricingPayload
            })
        });
        const result = await response.json();
        if (result.status === 'success') {
            var savedProject = (myProjects || []).find(function (item) { return Number(item.id) === Number(projectToEdit); });
            if (savedProject) {
                Object.assign(savedProject, window.PaidAppSetup ? PaidAppSetup.payload('edit') : {}, { instructions: instructions || '' });
                if (window.ProjectParameters && typeof window.ProjectParameters.update === 'function') window.ProjectParameters.update(savedProject);
            }
            if (typeof showToast === 'function') showToast(window.t('projectSaved', {}, lang));
            if (tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
            if (typeof window.markEditModalSavedState === 'function') {
                window.markEditModalSavedState();
            }
            if (typeof window.closeEditUnsavedModal === 'function') {
                window.closeEditUnsavedModal();
            }
            if (typeof window.consumeEditSaveAndCloseRequest === 'function') {
                window.consumeEditSaveAndCloseRequest();
            }
            closeEditModal(null, { force: true });
            loadProjects();
        } else {
            handleApiError(getBackendErrorCode(result), result && result.details ? result.details : {});
        }
    } catch (error) {
        console.error('Edit project error:', error);
        handleApiError('network_error');
    } finally {
        editBtn.innerText = originalText;
        editBtn.disabled = false;
        if (typeof window.updateEditSaveButtonState === 'function') {
            window.updateEditSaveButtonState();
        }
    }
}

/* ── Pipeline API wrappers (Sprint 2) ─────────────────────────────────────── */

/**
 * Ask backend to check Google Play and, if published, transition project → 'live'.
 * Returns { ok: true } on 2xx success, or { ok: false, message: string } on 4xx/error.
 */
async function apiPipelineRequestLive(appId) {
    try {
        var url = `${API_BASE}/api/pipeline/request-live`.replace('/api/api/', '/api/');
        var response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ app_id: Number(appId), owner_id: Number(userId), init_data: getTelegramInitDataRaw() })
        });
        var data = await response.json();
        if (response.ok && data.status === 'success') {
            return { ok: true, data: data };
        }
        var msg = (data && (data.message || data.error)) || null;
        return { ok: false, message: msg };
    } catch (err) {
        console.error('[apiPipelineRequestLive] network error:', err);
        return { ok: false, message: null };
    }
}

/**
 * Ask backend to perform a Soft Reset: transition project 'moderation' → 'testing'.
 * Returns { ok: true } on success, or { ok: false, message: string } on error.
 */
async function apiPipelineRequestRetest(appId, expectedRunIteration, settingsPayload) {
    try {
        var url = `${API_BASE}/api/pipeline/request-retest`.replace('/api/api/', '/api/');
        var response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                ...(settingsPayload || {}),
                app_id: Number(appId), owner_id: Number(userId),
                expected_run_iteration: Number(expectedRunIteration),
                init_data: typeof getTelegramInitDataRaw === 'function' ? getTelegramInitDataRaw() : ((tg && tg.initData) || '')
            })
        });
        var data = await response.json();
        if (response.ok && data.status === 'success') {
            return { ok: true, data: data };
        }
        var msg = (data && (data.detail || data.error || data.message)) || null;
        return { ok: false, message: msg };
    } catch (err) {
        console.error('[apiPipelineRequestRetest] network error:', err);
        return { ok: false, message: null };
    }
}

/**
 * Ask backend to delete/abandon the project that is currently in moderation.
 * Returns { ok: true } on success, or { ok: false, message: string } on error.
 */
async function apiPipelineDeleteProject(appId) {
    try {
        var url = `${API_BASE}/api/pipeline/delete-project`.replace('/api/api/', '/api/');
        var response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ app_id: Number(appId), owner_id: Number(userId) })
        });
        var data = await response.json();
        if (response.ok && data.status === 'success') {
            return { ok: true, data: data };
        }
        var msg = (data && (data.message || data.error)) || null;
        return { ok: false, message: msg };
    } catch (err) {
        console.error('[apiPipelineDeleteProject] network error:', err);
        return { ok: false, message: null };
    }
}

window.apiPipelineRequestLive   = apiPipelineRequestLive;
window.apiPipelineRequestRetest = apiPipelineRequestRetest;
window.apiPipelineDeleteProject = apiPipelineDeleteProject;

function _buildRestartSettingsPayload() {
    const name = document.getElementById('edit-name').value.trim();
    const instructions = document.getElementById('edit-description').value.trim();
    const iconUrl = document.getElementById('edit-icon').value.trim();
    const accessPayload = (window.AccessSetupManager && typeof window.AccessSetupManager.getEditPayload === 'function')
        ? window.AccessSetupManager.getEditPayload()
        : null;
    const accessMode = accessPayload ? String(accessPayload.mode || '') : '';
    const fallbackEditEmailMode = !!(window.editProjectFlow && window.editProjectFlow.emailMode);
    const fallbackGroupUrl = fallbackEditEmailMode ? '' : document.getElementById('edit-group').value.trim();
    const editEmailMode = accessPayload ? (String(accessPayload.test_mode || '') === 'email_list') : fallbackEditEmailMode;
    const googleGroupUrl = accessPayload
        ? String(accessPayload.google_group_url || '').trim()
        : fallbackGroupUrl;
    const targetLang = (document.getElementById('edit-target-lang').value || 'ALL').toUpperCase();
    const requestReviews = !!(document.getElementById('edit-request-reviews') && document.getElementById('edit-request-reviews').checked);
    const pricingPayload = buildProjectPricingPayload('edit');
    if (!pricingPayload) return null;

    if (!name) {
        if (tg.showAlert) tg.showAlert(t.fillFields);
        else alert(t.fillFields);
        return null;
    }

    if (accessPayload && !accessPayload.canSave) {
        _saveProjectAlert(window.t('completeChecklistError', {}, lang));
        if (typeof window.updateEditSaveButtonState === 'function') {
            window.updateEditSaveButtonState();
        }
        return null;
    }

    if (accessMode === 'custom_group' && !googleGroupUrl) {
        _saveProjectAlert(window.t('customGroupRequired', {}, lang));
        return null;
    }

    if (!editEmailMode && googleGroupUrl && !isValidGoogleGroupUrl(googleGroupUrl)) {
        handleApiError('invalid_google_group_url');
        return null;
    }

    const resolvedGoogleGroupUrl = editEmailMode
        ? null
        : (accessMode === 'custom_group'
            ? googleGroupUrl
            : (window.DEFAULT_GOOGLE_GROUP_URL || googleGroupUrl));

    const pricingState = getProjectPricingState('edit');
    const totalCost = (pricingState.mode === 'bounty' || pricingState.mode === 'hybrid')
        ? (pricingState.limitBounty * pricingState.bountyPerTester)
        : 0;
    const currentBalance = visibilityStats && typeof visibilityStats.balance_bust !== 'undefined'
        ? Number(visibilityStats.balance_bust || 0)
        : 0;
    if (totalCost > 0 && currentBalance < totalCost) {
        handleApiError('insufficient_bust_balance', {
            balance: currentBalance,
            balance_bust: currentBalance,
            required: totalCost,
            missing: Math.max(0, totalCost - currentBalance),
        });
        return null;
    }

    return {
        name,
        instructions: instructions,
        icon_url: iconUrl,
        google_group_url: resolvedGoogleGroupUrl,
        test_mode: editEmailMode ? 'email_list' : 'google_group',
        target_lang: targetLang,
        request_reviews: requestReviews,
        min_android_version: typeof normalizeMinAndroidVersion === 'function'
            ? normalizeMinAndroidVersion((document.getElementById('edit-min-android-version') || {}).value)
            : (parseInt((document.getElementById('edit-min-android-version') || {}).value, 10) || 0),
        accepts_email_testers: !!(document.getElementById('edit-app-accepts-email-testers') || {}).checked,
        ...pricingPayload,
    };
}

var _restartSettingsSubmitting = false;
async function confirmRestartFromSettings() {
    if (_restartSettingsSubmitting) return null;
    _restartSettingsSubmitting = true;
    try {return await _confirmRestartFromSettings();}
    finally {_restartSettingsSubmitting = false;}
}

async function _confirmRestartFromSettings() {
    if (!projectToEdit) return null;
    const appId = Number(projectToEdit);
    const retestContext = typeof window.getEditModalRetestContext === 'function' ? window.getEditModalRetestContext() : null;
    const restartAcceptsEmail = !!(document.getElementById('edit-app-accepts-email-testers') && document.getElementById('edit-app-accepts-email-testers').checked);
    var resolvedRestartEmail = await _resolveTesterEmailForSave('edit-app-tester-email', restartAcceptsEmail);
    if (!resolvedRestartEmail.ok) {
        if (resolvedRestartEmail.code === 'invalid') {
            _saveProjectAlert(window.t('invalidEmail', {}, lang));
        } else if (resolvedRestartEmail.code === 'save') {
            _saveProjectAlert(resolvedRestartEmail.message || window.t('emailSaveFailed', {}, lang));
        } else {
            _saveProjectAlert(window.t('testerEmailRequired', {}, lang));
        }
        return null;
    }
    await _persistEditEmailPreference(restartAcceptsEmail);
    const settingsPayload = _buildRestartSettingsPayload();
    if (!settingsPayload) return null;

    const editBtn = document.getElementById('t-editSave');
    const cancelBtn = document.getElementById('t-editCancel');
    if (editBtn && editBtn.classList.contains('is-processing')) return null;

    const processingLabel = window.t('archiveRestartProcessingBtn', {}, lang);
    if (typeof applyActionButtonProcessing === 'function') {
        applyActionButtonProcessing(editBtn, true, processingLabel);
    } else if (editBtn) {
        editBtn.innerText = processingLabel || '...';
        editBtn.disabled = true;
    }
    if (cancelBtn) cancelBtn.disabled = true;

    var succeeded = false;
    try {
        const result = retestContext
            ? await confirmModerationRetestFromSettings(appId, retestContext, settingsPayload)
            : await restartArchivedProject(appId, settingsPayload);
        succeeded = !!(result && result.status === 'success');
        if (succeeded) {
            if (typeof window.markEditModalSavedState === 'function') {
                window.markEditModalSavedState();
            }
            if (typeof window.closeEditUnsavedModal === 'function') {
                window.closeEditUnsavedModal();
            }
            if (typeof window.consumeEditSaveAndCloseRequest === 'function') {
                window.consumeEditSaveAndCloseRequest();
            }
            closeEditModal(null, { force: true });
        }
        return result;
    } finally {
        if (!succeeded) {
            if (cancelBtn) cancelBtn.disabled = false;
            if (typeof applyActionButtonProcessing === 'function') {
                applyActionButtonProcessing(editBtn, false);
            } else if (editBtn) {
                editBtn.innerText = window.t(retestContext ? 'moderationRetestSettingsContinue' : 'archiveRestartConfirmBtn', {}, lang);
                editBtn.disabled = false;
            }
            if (typeof window.updateEditSaveButtonState === 'function') {
                window.updateEditSaveButtonState();
            }
        }
    }
}
