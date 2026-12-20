/* app.js — thin bootstrap/facade (after Phase 5.1-5.4 split). */
/* Contains only: DOMContentLoaded bootstrap + window / window.App re-exports. */
/* All logic lives in js/app-config.js, app-api.js, app-actions.js, app-features.js. */

document.addEventListener('DOMContentLoaded', () => {
    if (ensureLanguageRuntimeConsistency()) {
        return;
    }

    if (localStorage.getItem('hideBanner') === 'true') {
        const banner = document.getElementById('main-banner');
        if (banner) banner.style.display = 'none';
    }

    refreshLanguageUi();
    if (typeof initHomeScreenPromo === 'function') {
        initHomeScreenPromo();
    }
    if (!hasTelegramUsername()) {
        showNoUsernameOverlay();
        return;
    }

    (async function() {
        // Resolve live Cloudflare tunnel URL from staging (no Vercel redeploy needed).
        if (typeof resolveTestApiBase === 'function') {
            await resolveTestApiBase();
        }

        var runtimeConfigPromise = loadRuntimeConfig();
        var bootstrapProfileSyncPromise = syncTelegramProfile();
        loadUserProfilePreferences().catch(function() {});

        syncUserTimezone(false).catch(() => {});

        function _restoreTestsScrollWhenSettled(promise) {
            var token = typeof window.getTestsScrollResumeToken === 'function' ? window.getTestsScrollResumeToken() : null;
            var restore = function() {
                if (typeof window.restoreTestsScrollAfterResume === 'function') {
                    window.restoreTestsScrollAfterResume(token);
                }
            };
            if (promise && typeof promise.then === 'function') {
                promise.then(restore, restore);
            } else {
                restore();
            }
        }

        function _resumeMassInviteSafely() {
            loadRuntimeConfig({ onResume: true });
            if (typeof resumeMassInviteIfNeeded === 'function') {
                resumeMassInviteIfNeeded().catch(function () {});
            }
        }

        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                if (typeof window.rememberTestsScrollForResume === 'function') {
                    window.rememberTestsScrollForResume();
                }
                return;
            }
            _resumeMassInviteSafely();
            if (_pendingScreenshotReminderUsername !== null) {
                const username = _pendingScreenshotReminderUsername;
                _pendingScreenshotReminderUsername = null;
                setTimeout(() => showScreenshotCompleteModal(username), 300);
            }
            _syncActiveTimerState();
            var hasPendingFeedback = typeof hasPendingFeedbackCheckins === 'function' && hasPendingFeedbackCheckins();
            if (hasPendingFeedback && typeof revealAllFeedbackPendingHints === 'function') {
                revealAllFeedbackPendingHints();
            }
            // Drop stale Confirm-ready state when local calendar day rolls over.
            if (typeof _loadTimerReadyState === 'function') {
                _loadTimerReadyState();
            }
            if (typeof _applyPersistedReadyTimerButtons === 'function') {
                _applyPersistedReadyTimerButtons();
            }
            if (hasPendingFeedback) {
                _lastFetchTimes.tests = 0;
                if (typeof syncPendingFeedbackCheckinsFromServer === 'function') {
                    syncPendingFeedbackCheckinsFromServer().catch(function() {});
                }
            }
            if (typeof refreshHomeScreenStatus === 'function') {
                refreshHomeScreenStatus({ force: true });
            }
            if (typeof window.refreshVisibleTests === 'function') {
                _restoreTestsScrollWhenSettled(window.refreshVisibleTests());
            } else if (hasPendingFeedback) {
                _restoreTestsScrollWhenSettled(loadTasks(true).catch(function() {}));
            } else {
                _restoreTestsScrollWhenSettled();
            }
            if (typeof window.refreshVisibleProjects === 'function') {
                window.refreshVisibleProjects(true).catch(function() {});
            }
        });

        window.addEventListener('focus', function() {
            _resumeMassInviteSafely();
            _syncActiveTimerState();
            var hasPendingFeedback = typeof hasPendingFeedbackCheckins === 'function' && hasPendingFeedbackCheckins();
            if (hasPendingFeedback && typeof revealAllFeedbackPendingHints === 'function') {
                revealAllFeedbackPendingHints();
            }
            if (hasPendingFeedback) {
                _lastFetchTimes.tests = 0;
                if (typeof syncPendingFeedbackCheckinsFromServer === 'function') {
                    syncPendingFeedbackCheckinsFromServer().catch(function() {});
                }
            }
            if (typeof window.refreshVisibleTests === 'function') {
                _restoreTestsScrollWhenSettled(window.refreshVisibleTests());
            } else if (hasPendingFeedback) {
                _restoreTestsScrollWhenSettled(loadTasks(true).catch(function() {}));
            } else {
                _restoreTestsScrollWhenSettled();
            }
            if (typeof window.refreshVisibleProjects === 'function') {
                window.refreshVisibleProjects(false).catch(function() {});
            }
        });

        window.addEventListener('pageshow', function() {
            _resumeMassInviteSafely();
            _syncActiveTimerState();
            if (typeof hasPendingFeedbackCheckins === 'function'
                && hasPendingFeedbackCheckins()
                && typeof revealAllFeedbackPendingHints === 'function') {
                revealAllFeedbackPendingHints();
            }
            if (typeof window.refreshVisibleTests === 'function') {
                _restoreTestsScrollWhenSettled(window.refreshVisibleTests());
            } else {
                _restoreTestsScrollWhenSettled();
            }
            if (typeof window.refreshVisibleProjects === 'function') {
                window.refreshVisibleProjects(false).catch(function() {});
            }
        });

        document.addEventListener('pointerdown', (event) => {
            const menu = document.getElementById('system-drop-menu');
            if (!menu || !menu.classList.contains('active')) return;
            if (!menu.contains(event.target)) {
                menu.classList.remove('active');
            }
        });

        _loadFirstDayScreenshotState();
        _loadCustomGroupJoinedState();
        if (typeof _loadCustomGroupWaitState === 'function') _loadCustomGroupWaitState();
        _loadTimerReadyState();
        _loadPersistedActiveTimer();
        if (typeof initTelegramBackButton === 'function') {
            initTelegramBackButton();
        }
        try {
            var webApp = (window.Telegram && window.Telegram.WebApp) || window.tg;
            if (webApp && typeof webApp.onEvent === 'function') {
                webApp.onEvent('activated', function() {
                    _resumeMassInviteSafely();
                    if (typeof hasPendingFeedbackCheckins === 'function'
                        && hasPendingFeedbackCheckins()
                        && typeof revealAllFeedbackPendingHints === 'function') {
                        revealAllFeedbackPendingHints();
                    }
                });
            }
        } catch (e) {}

        console.log('[DEBUG] bootstrap IIFE started');
        var profileSyncResult = await bootstrapProfileSyncPromise;
        console.log('[DEBUG] bootstrap: profileSync done, ok=', profileSyncResult && profileSyncResult.ok);
        if (profileSyncResult && profileSyncResult.is_banned) {
            showBanScreen(profileSyncResult);
            return;
        }
        await bootstrapInterfaceLanguage({ profileSyncResult: profileSyncResult });
        await runtimeConfigPromise;
        var guestIntent = _parseGuestClaimIntent();
        if (guestIntent) {
            await _handleGuestClaimIntent(guestIntent);
        } else {
            var mutualIntent = _parseMutualInviteIntent();
            if (mutualIntent) {
                await _handleMutualInviteIntent(mutualIntent);
            }
        }

        var startBackgroundBootstrap = function() {
            loadTasks().catch(function(e) { console.error('Bootstrap loadTasks error:', e); });
            if (typeof syncPendingFeedbackCheckinsFromServer === 'function') {
                syncPendingFeedbackCheckinsFromServer().catch(function() {});
            }
            loadReliabilitySummary().catch(function(e) { console.error('Bootstrap loadReliabilitySummary error:', e); });
            loadReliabilityBreakdown(true).catch(function(e) { console.error('Bootstrap loadReliabilityBreakdown error:', e); });
            loadIncomingOffers().catch(function(e) { console.error('Bootstrap loadIncomingOffers error:', e); });
            if (typeof loadBountyApplications === 'function') {
                loadBountyApplications().catch(function(e) { console.error('Bootstrap loadBountyApplications error:', e); });
            }
            try { startOffersPolling(); } catch (e) { console.error('Bootstrap startOffersPolling error:', e); }
            try {
                if (typeof startBountyApplicationsPolling === 'function') startBountyApplicationsPolling();
            } catch (e) { console.error('Bootstrap startBountyApplicationsPolling error:', e); }
            try { startMarketPolling(); } catch (e) { console.error('Bootstrap startMarketPolling error:', e); }
            loadEvents().catch(function(e) { console.error('Bootstrap loadEvents error:', e); });
            loadExternalCounts().catch(function(e) { console.error('Bootstrap loadExternalCounts error:', e); });
            if (typeof loadGuestApps === 'function') {
                loadGuestApps().catch(function(e) { console.error('Bootstrap loadGuestApps error:', e); });
            }
            try { scheduleDeferredBootstrap(); } catch (e) { console.error('Bootstrap deferred error:', e); }
        };
        if (window.__tgDeeplinkLoaderKind === 'contribution') {
            console.log('[DEBUG] bootstrap: fast-tracking contribution deep-link before background fetches');
            await _handleInitialRoute();
            startBackgroundBootstrap();
        } else {
            startBackgroundBootstrap();
            console.log('[DEBUG] bootstrap: all fire-and-forget launched, calling _handleInitialRoute');
            await _handleInitialRoute();
        }
        _resumeMassInviteSafely();
        if (typeof initBrowserBackFallback === 'function') {
            initBrowserBackFallback();
        }
        console.log('[DEBUG] bootstrap IIFE completed successfully');
    })().catch(function(error) {
        console.error('Initial bootstrap failed:', error);
    });
});

Object.assign(window, {
    GUEST_CLAIM_COMMUNITY_URL,
    resolveInterfaceLanguage,
    applyInterfaceLanguageFromServer,
    bootstrapInterfaceLanguage,
    fetchWithRetry,
    markMutualOfferPendingUi,
    markBountyApplicationPendingUi,
    loadAllData,
    hasMarketCache,
    hydrateMarketFromCache,
    getMarketFeedState,
    resetMarketFeedStates,
    setMarketForceSkeleton,
    refreshLanguageUi,
    syncAutoAcceptToggleUi,
    syncAutoAcceptSectionUi,
    initHomeScreenPromo,
    syncHomeScreenUi,
    refreshHomeScreenStatus,
    addDevTestHubToHomeScreen,
    dismissHomeScreenBanner,
    applyLanguage,
    showAutoAcceptSectionInfo,
    showAutoAcceptMutualInfo,
    handleAutoAcceptMutualToggle,
    showAutoAcceptBountyInfo,
    handleAutoAcceptBountyToggle,
    syncAutoAcceptBountyToggleUi,
    loadBountyApplications,
    renderBountyApplications,
    decideBountyApplication,
    startBountyApplicationsPolling,
    focusIncomingBountyApplication,
    showDeviceProfileInfo,
    openDeviceInfoEditorModal,
    closeDeviceInfoEditorModal,
    saveDeviceInfoFromModal,
    openSettingsEmailModal,
    closeSettingsEmailModal,
    saveSettingsEmail,
    deleteSettingsEmail,
    populateSettingsEmail,
    syncSettingsEmailRowUi,
    detectAndroidVersionInModal,
    openDeviceProfileFromPrompt,
    closeDeviceProfileBanner,
    populateDeviceInfoSettings,
    applyDeviceInfoFromProfile,
    syncDeviceProfileUi,
    renderFeedbackDeviceInfoBlock,
    copyFeedbackCardContent,
    formatDeviceInfoForCopy,
    buildPublicDeviceLine,
    parseDeviceInfoData,
    toggleLanguage,
    loadTasks,
    loadIncomingOffers,
    loadMutualFeed,
    loadGuestApps,
    loadBountyFeed,
    loadEvents,
    loadProjects,
    persistProjectsCacheSnapshot,
    forceRefreshMarket,
    getLocalDate,
    getRuDaysWord,
    formatEditProjectCreatedAt,
    getOfferApiError,
    decideOffer,
    createMutualOffer,
    sendMutualOffer,
    joinMutual,
    joinDirect,
    joinBounty,
    openJoinBountyConfirmModal,
    closeJoinBountyConfirmModal,
    confirmJoinBounty,
    registerJoinBountyContext,
    startTimer,
    openPlay,
    handleFirstDownload,
    handleScreenshotAndConfirm,
    submitIssueReport,
    sendReport,
    toggleVisibility,
    getProjectVisibilityMode,
    setProjectVisibilityMode,
    confirmDropTest,
    confirmLeaveMutual,
    confirmKickTester,
    confirmOvertimeLeave,
    openEarnBustModal,
    toggleGuestProjectsAccordion,
    openGuestProjectsTesterSearch,
    loadExternalCounts,
    getExternalCounts,
    updateGuestProjectsFilter,
    showMoreGuestProjects,
    getGuestProjectsPageSize,
    getFilteredGuestProjects,
    getVisibleGuestProjects,
    canShowMoreGuestProjects,
    getGuestProjectAvailableLangs,
    normalizeGuestInviteLanguage,
    getDefaultGuestInviteLanguage,
    buildGuestClaimStartappValue,
    _canUserClaimGuestApp,
    _loadGuestAppPreview,
    _executeGuestClaimIntent,
    buildGuestInviteDeepLink,
    buildProjectReferralStartLink,
    buildExternalClaimStartLink,
    submitManualExternalTrack,
    startExternalTrackingSession,
    submitExternalTrackingProof,
    submitExternalDailyCheckin,
    cancelExternalTracking,
    unlinkGuestRelationship,
    buildCheckpointTestLink,
    buildTesterReminderDeepLink,
    getDefaultCheckpointReportLanguage,
    buildCheckpointReportPrefill,
    sendCheckpointScreenshotAndConfirm,
    initiateProjectFeedback,
    hasPendingFeedbackCheckins,
    isTestFeedbackCheckinPending,
    markTestFeedbackCheckinPending,
    clearTestFeedbackCheckinPending,
    applyTestFeedbackCheckinPendingUi,
    clearCompletedPendingFeedbackCheckins,
    syncPendingFeedbackCheckinsFromServer,
    openProjectFeedback,
    sendProjectFeedbackMedia,
    openFeedbackRewardModal,
    closeFeedbackRewardModal,
    canPromptPlayReview,
    canTogglePlayReview,
    getPlayReviewStatus,
    isPlayReviewMarked,
    getPlayReviewUrl,
    setPlayReviewSubmittedPending,
    setFeedbackRewardBust,
    nudgeFeedbackRewardBust,
    applyFeedbackRewardQuickReply,
    setFeedbackRewardKarma,
    submitFeedbackReward,
    sendFeedback,
    submitFeedback,
    submitSocialLink,
    saveProjectSync,
    loadArchivedProjects,
    loadReliabilitySummary,
    loadReliabilityBreakdown,
    confirmHardDelete,
    showBanScreen,
    submitBanAppeal,
    openBanUserModal,
    closeBanUserModal,
    submitBanUser,
    fetchKarmaBreakdown,
    fetchContributionStats,
    fetchContributionCurrent,
    fetchContributionHistory,
    claimContributionPrize,
    sendKarmaReward,
    confirmStart,
    showCheckinRewardToasts,
    handleClaimGrantClick,
    claimEarlyFinishBonus,
    deleteTester,
    resolveAccessError,
    contactAccessTester,
    deleteAccessTester,
    assertOwnerCanTakeForeignTests,
    ownerHasPendingAccessIssue,
    updateOwnerAccessIssueBanner,
    openOwnerAccessIssueProject,
    confirmDeleteProject,
    formatAmountValue,
    formatBustAmount,
    setProjectMode,
    updateProjectPricing,
    setProjectTargetLang,
    getApiErrorMessage,
    startMassInvite,
    resumeMassInviteIfNeeded,
    resetMassInviteCooldown,
    getReliabilityState,
    rerenderDynamicUi,
    refreshActiveTabData,
    saveProject,
    confirmEmailWarning,
    saveProjectEdit,
    confirmRestartFromSettings,
    restartArchivedProject,
    openProjectTransferModal,
    closeProjectTransferModal,
    resetProjectTransferRecipient,
    searchProjectTransferUser,
    generateProjectTransferLink,
    publishProjectToMarket,
    showFeedbackRewardKarmaInfo,
    isFirstDayScreenshotVisible,
    setFirstDayScreenshotVisible,
    isCustomGroupJoined,
    markCustomGroupJoined,
    startCustomGroupAccessWait,
    getCustomGroupAccessWaitRemainingMs
});

Object.assign(window.App, {
    tg,
    API_BASE,
    userId,
    userEmail: _userEmail,
    autoAcceptMutual: _autoAcceptMutualEnabled,
    attachDeviceInfoToBugs: _attachDeviceInfoToBugs,
    deviceInfo: _deviceInfo,
    deviceProfileComplete: _deviceProfileComplete,
    deviceProfileRewardClaimed: _deviceProfileRewardClaimed,
    getProjectVisibilityMode: getProjectVisibilityMode,
    getState: () => ({
        lang,
        appLang,
        userEmail: _userEmail,
        autoAcceptMutual: _autoAcceptMutualEnabled,
    attachDeviceInfoToBugs: _attachDeviceInfoToBugs,
    deviceInfo: _deviceInfo,
    deviceProfileComplete: _deviceProfileComplete,
    deviceProfileRewardClaimed: _deviceProfileRewardClaimed,
        myTests,
        incomingOffers,
        myProjects,
        guestProjects,
        mutualSeeking,
        mutualPrelaunch,
        mutualIsolated,
        bountyContracts,
        communityEvents,
        eventsExpanded,
        externalCounts: getExternalCounts(),
        visibilityStats,
        reliabilitySummary,
        reliabilityBreakdown,
        archivedProjects,
        activeProjectFeedbackAppId: _activeProjectFeedbackAppId,
        activeProjectFeedbackItems: _activeProjectFeedbackItems,
    }),
    refreshLanguageUi,
    applyLanguage,
    loadTasks,
    loadProjects,
    loadEvents,
    loadMutualFeed,
    loadBountyFeed,
    loadArchivedProjects,
    loadReliabilitySummary,
    loadReliabilityBreakdown,
    saveProject,
    setProjectTargetLang,
    saveProjectEdit,
    openProjectTransferModal,
    closeProjectTransferModal,
    searchProjectTransferUser,
    generateProjectTransferLink,
    publishProjectToMarket,
    startMassInvite,
    resumeMassInviteIfNeeded,
    resetMassInviteCooldown,
    loadExternalCounts,
    getExternalCounts,
    joinDirect,
    buildProjectReferralStartLink,
    submitManualExternalTrack,
    startExternalTrackingSession,
    submitExternalTrackingProof,
    submitExternalDailyCheckin,
    cancelExternalTracking,
    buildExternalClaimStartLink,
    showBanScreen,
    submitBanAppeal,
    openBanUserModal,
    closeBanUserModal,
    submitBanUser
});
