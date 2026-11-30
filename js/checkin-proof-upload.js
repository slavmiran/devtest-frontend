/* Screenshot proof upload: 1..5 images, retry-safe identity, non-blocking queue. */

var CHECKIN_PROOF_MAX_FILES = 5;
var CHECKIN_PROOF_UPLOAD_CONCURRENCY = 2;
var _checkinProofUploadState = {
    appId: null,
    progressId: null,
    files: [],
    previewUrls: [],
    fingerprints: [],
    invalidFingerprints: [],
    invalidFileReason: '',
    repeatWarnings: {},
    checkingFiles: false,
    selectionGeneration: 0,
    idempotencyKey: '',
    submissionMode: 'standard',
    catchupRequested: false,
};
var _checkinProofPendingAppIds = {};
var _checkinProofUploadQueue = [];
var _checkinProofActiveJobs = 0;
// File objects stay only in this open tab, never in persistent web storage.
var _checkinProofRetryDrafts = new Map();

function _proofDraftKey(progressId, mode) {
    var actor = typeof userId === 'undefined' ? '' : String(userId);
    var test = typeof myTests !== 'undefined' && Array.isArray(myTests)
        ? myTests.find(function(item) { return Number(item.progress_id) === Number(progressId); }) : null;
    return actor + ':' + _checkinProofSessionKey(progressId) + ':' + (mode || 'standard')
        + ':' + Number(test && test.run_iteration || 1);
}

// A reply/draft belongs to one account, participation and displayed testing day.
// In particular, a completed upload from yesterday must not finish today's card.
function _isCheckinProofContextCurrent(job, test) {
    test = test || _checkinProofTest(job.appId);
    if (!test || (job.actor && String(userId) !== String(job.actor))
        || Number(test.progress_id) !== Number(job.progressId)
        || (job.expectedRun && Number(test.run_iteration || 1) !== Number(job.expectedRun))
        || (job.viewDate && job.viewDate !== getLocalDate())
        || (job.expectedStart && String(test.start_date || '').slice(0, 10) !== job.expectedStart)) return false;
    var day = typeof getResolvedTestingDay === 'function' ? getResolvedTestingDay(test) : Number(test.testing_days || 0);
    return !job.expectedDay || Number(day) === Number(job.expectedDay);
}

function _releaseCheckinProofJob(job) {
    var pending = _checkinProofPendingAppIds[Number(job.appId)];
    // An old account/day can finish while a new upload for this app is running.
    if (pending === job || pending === true) delete _checkinProofPendingAppIds[Number(job.appId)];
}

function restoreCheckinProofRetryDraft() {
    var state = _checkinProofUploadState;
    var key = _proofDraftKey(state.progressId, state.submissionMode);
    var draft = _checkinProofRetryDrafts.get(key);
    if (!draft || draft.appId !== state.appId || draft.catchupRequested !== state.catchupRequested
        || !_isCheckinProofContextCurrent(draft)) return false;
    state.files = draft.files.slice();
    state.idempotencyKey = draft.idempotencyKey;
    state.fingerprints = draft.fingerprints ? draft.fingerprints.slice() : state.files.map(_checkinProofMetadataFingerprint);
    state.invalidFingerprints = (draft.invalidFingerprints || []).slice();
    state.invalidFileReason = draft.invalidFileReason || '';
    state.reportKind = draft.reportKind || 'screenshot';
    state.note = draft.note || '';
    var restoredNote = document.getElementById('unified-report-note');
    if (restoredNote) restoredNote.value = state.note;
    state.retrySignature = JSON.stringify([state.reportKind, state.note, state.fingerprints]);
    state.previewUrls = state.files.map(function(file) { return URL.createObjectURL(file); });
    _renderCheckinProofPreviews();
    _refreshCheckinProofReuse();
    _syncCheckinProofControls();
    _setCheckinProofAlert(window.t(_checkinProofHasInvalidFiles()
        ? (state.invalidFileReason === 'report_image_unreadable' ? 'report_image_unreadable' : 'checkinProofUsedFilesHint')
        : 'checkinProofDraftRestored', {}, lang));
    return true;
}

function isScreenshotProofUploadEnabled() {
    return !!(window.App && window.App.screenshotProofUploadEnabled === true);
}

function isInternalScreenshotProofUploadEnabled(testOrAppId) {
    var test = (testOrAppId && typeof testOrAppId === 'object')
        ? testOrAppId
        : (typeof _checkinProofTest === 'function' ? _checkinProofTest(testOrAppId) : null);
    if (test && (test.is_external === true || test.is_guest === true || String(test.flow || '') === 'external')) return false;
    return isScreenshotProofUploadEnabled();
}

function tInternalCheckinCopy(legacyKey, proofKey, params, language) {
    var unconfirmed = typeof isRuntimeConfigReady === 'function' && !isRuntimeConfigReady();
    return window.t((unconfirmed || isScreenshotProofUploadEnabled()) ? proofKey : legacyKey, params || {}, language || lang);
}

function _checkinProofTest(appId) {
    if (typeof window.getMyTestById === 'function') return window.getMyTestById(appId);
    if (typeof myTests !== 'undefined' && Array.isArray(myTests)) {
        return myTests.find(function(item) { return Number(item.id) === Number(appId); }) || null;
    }
    return null;
}

function _checkinProofSessionKey(progressId) {
    var localDate = typeof getLocalDate === 'function' ? getLocalDate() : new Date().toISOString().slice(0, 10);
    return 'checkinProofUpload:v1:' + String(Number(progressId) || 0) + ':' + localDate;
}

function _newCheckinProofUuid() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    var bytes = new Uint8Array(16);
    if (window.crypto && typeof window.crypto.getRandomValues === 'function') window.crypto.getRandomValues(bytes);
    else for (var i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    var hex = Array.from(bytes).map(function(value) { return value.toString(16).padStart(2, '0'); }).join('');
    return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

function _loadOrCreateCheckinProofKey(progressId) {
    var storageKey = _checkinProofSessionKey(progressId);
    try {
        var existing = String(sessionStorage.getItem(storageKey) || '').trim().toLowerCase();
        if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(existing)) return existing;
    } catch (error) {}
    var created = _newCheckinProofUuid();
    try { sessionStorage.setItem(storageKey, created); } catch (error) {}
    return created;
}

function _clearCheckinProofKey(progressId) {
    try { sessionStorage.removeItem(_checkinProofSessionKey(progressId)); } catch (error) {}
}

var CHECKIN_PROOF_KARMA_ICON_HTML = '<img src="images/Icons/Yin_yang.svg" class="checkin-proof-karma-icon" alt="☯" width="14" height="14">';
var _checkinProofAlertTimer = null;

function _setCheckinProofAlert(message, allowFilePicker) {
    var alertEl = document.getElementById('checkin-proof-upload-alert');
    if (!alertEl) return;
    if (_checkinProofAlertTimer) {
        clearTimeout(_checkinProofAlertTimer);
        _checkinProofAlertTimer = null;
    }
    var text = String(message || '').trim();
    if (!text) {
        alertEl.hidden = true;
        alertEl.innerHTML = '';
        return;
    }
    alertEl.innerHTML = '<span class="checkin-proof-alert-icon" aria-hidden="true">⚠️</span><span class="checkin-proof-alert-text">' + text + '</span>';
    alertEl.hidden = false;
    if (allowFilePicker) {
        var retry = document.createElement('button');
        retry.type = 'button'; retry.className = 'btn btn-secondary checkin-proof-files-retry';
        retry.textContent = window.t('report_choose_from_files', {}, lang);
        retry.onclick = function() { chooseCheckinProofFile('files'); };
        alertEl.querySelector('.checkin-proof-alert-text').appendChild(retry);
        return; // Keep the recovery action visible until the next selection/reset.
    }
    _checkinProofAlertTimer = setTimeout(function() {
        if (alertEl) {
            alertEl.hidden = true;
            alertEl.innerHTML = '';
        }
        _checkinProofAlertTimer = null;
    }, 6000);
}

function _setCheckinProofStatus(message, kind) {
    var element = document.getElementById('checkin-proof-upload-status');
    if (!element) return;
    var text = String(message || '').trim();
    if (!text) {
        element.innerHTML = '';
        element.hidden = true;
        element.className = 'checkin-proof-upload-status';
        return;
    }
    element.hidden = false;
    element.innerHTML = text;
    element.classList.toggle('is-error', kind === 'error');
    element.classList.toggle('is-success', kind === 'success');
    element.classList.toggle('is-incentive', kind === 'incentive');
    element.classList.toggle('is-bonus', kind === 'bonus');
}

function _renderCheckinProofProgress(count) {
    var safeCount = Math.max(0, Number(count) || 0);
    if (safeCount <= 0) return '';
    var isBonus = safeCount >= 3;
    var maxTarget = 3;
    var displayedMax = safeCount > 3 ? CHECKIN_PROOF_MAX_FILES : maxTarget;
    var countText = safeCount + ' ' + window.t('checkinProofOf', {}, lang) + ' ' + displayedMax;

    var bonusAmountFormatted = (lang === 'ru') ? '0,1' : '0.1';
    if (safeCount >= 5) {
        bonusAmountFormatted = (lang === 'ru') ? '0,3' : '0.3';
    } else if (safeCount === 4) {
        bonusAmountFormatted = (lang === 'ru') ? '0,2' : '0.2';
    }

    var chipClass = 'checkin-proof-bonus-chip is-inactive';
    var chipText = '';
    if (!isBonus) {
        chipClass = 'checkin-proof-bonus-chip is-inactive';
        chipText = window.t('checkinProofBonusInactive', { karmaIcon: CHECKIN_PROOF_KARMA_ICON_HTML }, lang);
    } else if (safeCount === 3) {
        chipClass = 'checkin-proof-bonus-chip is-active';
        chipText = window.t('checkinProofBonusActive', { amount: bonusAmountFormatted, karmaIcon: CHECKIN_PROOF_KARMA_ICON_HTML }, lang);
    } else if (safeCount === 4) {
        chipClass = 'checkin-proof-bonus-chip is-active is-boosted';
        chipText = window.t('checkinProofBonusActive', { amount: bonusAmountFormatted, karmaIcon: CHECKIN_PROOF_KARMA_ICON_HTML }, lang);
    } else {
        chipClass = 'checkin-proof-bonus-chip is-active is-boosted is-max';
        chipText = window.t('checkinProofBonusMax', { amount: bonusAmountFormatted, karmaIcon: CHECKIN_PROOF_KARMA_ICON_HTML }, lang);
    }

    var seg1 = safeCount >= 1 ? ' is-filled' : '';
    var seg2 = safeCount >= 2 ? ' is-filled' : '';
    var seg3 = safeCount >= 3 ? ' is-filled' : '';
    var seg4 = safeCount >= 4 ? ' is-filled' : '';
    var seg5 = safeCount >= 5 ? ' is-filled' : '';

    var noteText = '';
    if (safeCount === 1) {
        noteText = window.t('checkinProofProgressNote1', {}, lang);
    } else if (safeCount === 2) {
        noteText = window.t('checkinProofProgressNote2', {}, lang);
    } else if (safeCount === 3) {
        noteText = window.t('checkinProofProgressNoteBonus', {}, lang);
    } else if (safeCount === 4) {
        noteText = window.t('checkinProofProgressNoteBonus4', {}, lang);
    } else {
        noteText = window.t('checkinProofProgressNoteBonus5', {}, lang);
    }

    return (
        '<div class="checkin-proof-progress-card">' +
            '<div class="checkin-proof-progress-top">' +
                '<div class="checkin-proof-counter">' +
                    '<span class="checkin-proof-counter-label">' + window.t('checkinProofCounterLabel', {}, lang) + '</span> ' +
                    '<strong class="checkin-proof-counter-val">' + countText + '</strong>' +
                '</div>' +
                '<div class="' + chipClass + '">' +
                    chipText +
                '</div>' +
            '</div>' +
            '<div class="checkin-proof-segments" aria-hidden="true">' +
                '<div class="checkin-proof-segments-base">' +
                    '<span class="checkin-proof-segment' + seg1 + '"></span>' +
                    '<span class="checkin-proof-segment' + seg2 + '"></span>' +
                    '<span class="checkin-proof-segment' + seg3 + '"></span>' +
                '</div>' +
                '<div class="checkin-proof-segments-extra">' +
                    '<span class="checkin-proof-segment is-extra' + seg4 + '"></span>' +
                    '<span class="checkin-proof-segment is-extra' + seg5 + '"></span>' +
                '</div>' +
            '</div>' +
            '<div class="checkin-proof-progress-note">' +
                noteText +
            '</div>' +
        '</div>'
    );
}

function _updateCheckinProofFileStatus() {
    if (typeof syncUnifiedReport === 'function' && _checkinProofUploadState.reportContext) {
        _setCheckinProofStatus('', '');
        syncUnifiedReport();
        return;
    }
    var count = _checkinProofUploadState.files.length;
    if (count <= 0) {
        _setCheckinProofStatus('', '');
    } else if (count < 3) {
        _setCheckinProofStatus(_renderCheckinProofProgress(count), 'incentive');
    } else if (count === 3) {
        _setCheckinProofStatus(_renderCheckinProofProgress(count), 'bonus');
    } else if (count === 4) {
        _setCheckinProofStatus(_renderCheckinProofProgress(count), 'bonus bonus-boost');
    } else {
        _setCheckinProofStatus(_renderCheckinProofProgress(count), 'bonus bonus-max');
    }
}

function _revokeCheckinProofPreviews() {
    (_checkinProofUploadState.previewUrls || []).forEach(function(url) {
        try { URL.revokeObjectURL(url); } catch (error) {}
    });
    _checkinProofUploadState.previewUrls = [];
}

function _renderCheckinProofPreviews() {
    var grid = document.getElementById('checkin-proof-preview-grid');
    var wrap = document.getElementById('checkin-proof-preview-wrap');
    var picker = document.getElementById('checkin-proof-picker');
    if (!grid || !wrap) return;
    grid.innerHTML = '';
    _checkinProofUploadState.previewUrls.forEach(function(url, index) {
        var item = document.createElement('div');
        item.className = 'checkin-proof-preview-item';
        var file = _checkinProofUploadState.files[index];
        var invalid = (_checkinProofUploadState.invalidFingerprints || []).indexOf(_checkinProofUploadState.fingerprints[index]) >= 0;
        var matchingDay = (_checkinProofUploadState.repeatWarnings || {})[_checkinProofUploadState.fingerprints[index]];
        if (!invalid && matchingDay) {
            item.classList.add('has-content-match');
            item.title = window.t('checkinProofContentMatchHint', { day: matchingDay }, lang);
            var badge = document.createElement('span');
            badge.className = 'checkin-proof-content-match-label';
            badge.textContent = window.t('checkinProofContentMatch', {}, lang);
            item.appendChild(badge);
        }
        if (invalid) {
            item.classList.add('is-invalid');
            item.setAttribute('aria-invalid', 'true');
            var label = document.createElement('span');
            label.className = 'checkin-proof-preview-error';
            label.textContent = window.t(/^report_image_/.test(_checkinProofUploadState.invalidFileReason) ? 'checkinProofImageInvalid' : _checkinProofUploadState.invalidFileReason === 'duplicate_screenshot_selected'
                ? 'checkinProofRepeatedFile' : 'checkinProofAlreadyUsed', {}, lang);
            item.title = label.textContent;
            item.appendChild(label);
        }
        var isVideo = file && file.type.indexOf('video/') === 0;
        var image = document.createElement(isVideo ? 'video' : 'img');
        image.src = url;
        if (isVideo) {
            image.preload = 'metadata'; image.muted = true; image.playsInline = true;
            var duration = document.createElement('span');
            duration.className = 'report-video-duration'; duration.textContent = '▶';
            image.onloadedmetadata = function() {
                var seconds = Number(image.duration || 0);
                duration.textContent = '▶ ' + Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
            };
            item.appendChild(duration);
        } else if (!invalid && typeof openReportImageEditor === 'function') {
            var edit = document.createElement('button'); edit.type = 'button';
            edit.className = 'checkin-proof-preview-edit'; edit.textContent = '✎';
            edit.setAttribute('aria-label', reportCopy('edit'));
            edit.onclick = function() { openReportImageEditor(index); };
            item.appendChild(edit);
        }
        image.alt = window.t('checkinProofPreviewAlt', {}, lang);
        var remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'checkin-proof-preview-remove';
        remove.setAttribute('aria-label', window.t('checkinProofRemove', {}, lang));
        remove.textContent = '×';
        remove.onclick = function() { removeCheckinProofFile(index); };
        item.appendChild(image);
        item.appendChild(remove);
        grid.appendChild(item);
    });
    var matchNotice = document.getElementById('checkin-proof-content-match-notice');
    if (!matchNotice) {
        matchNotice = document.createElement('p');
        matchNotice.id = 'checkin-proof-content-match-notice';
        matchNotice.className = 'checkin-proof-content-match-notice';
        matchNotice.setAttribute('role', 'status');
        wrap.appendChild(matchNotice);
    }
    matchNotice.hidden = !grid.querySelector('.has-content-match');
    matchNotice.textContent = window.t('checkinProofContentMatchNotice', {}, lang);
    if (_checkinProofUploadState.files.length < CHECKIN_PROOF_MAX_FILES) {
        var add = document.createElement('button');
        add.type = 'button';
        add.className = 'checkin-proof-preview-add';
        add.onclick = chooseCheckinProofFile;
        var plus = document.createElement('span');
        plus.textContent = '+';
        var label = document.createElement('small');
        label.textContent = window.t('checkinProofAdd', {}, lang);
        add.appendChild(plus);
        add.appendChild(label);
        grid.appendChild(add);
    }
    wrap.hidden = _checkinProofUploadState.files.length === 0;
    if (picker) picker.hidden = _checkinProofUploadState.files.length > 0;
}

function _checkinProofHasInvalidFiles() {
    var invalid = _checkinProofUploadState.invalidFingerprints || [];
    return (_checkinProofUploadState.fingerprints || []).some(function(value) { return invalid.indexOf(value) >= 0; });
}

function _syncCheckinProofControls() {
    var submit = document.getElementById('checkin-proof-submit');
    if (submit) submit.disabled = _checkinProofUploadState.files.length < 1 || _checkinProofUploadState.checkingFiles || _checkinProofHasInvalidFiles();
    var picker = document.getElementById('checkin-proof-picker');
    if (picker) picker.disabled = _checkinProofUploadState.checkingFiles;
    document.querySelectorAll('.checkin-proof-preview-add, .checkin-proof-files-retry').forEach(function(addButton) {
        addButton.disabled = _checkinProofUploadState.checkingFiles;
    });
    var label = document.getElementById('t-checkinProofSubmit');
    if (label) label.textContent = window.t('checkinProofSubmit', {}, lang);
    if (typeof syncUnifiedReport === 'function') syncUnifiedReport();
}

function _resetCheckinProofSelection() {
    _revokeCheckinProofPreviews();
    _checkinProofUploadState.viewDate = getLocalDate();
    _checkinProofUploadState.files = [];
    _checkinProofUploadState.fingerprints = [];
    _checkinProofUploadState.invalidFingerprints = [];
    _checkinProofUploadState.invalidFileReason = '';
    _checkinProofUploadState.repeatWarnings = {};
    _checkinProofUploadState.reportKind = 'screenshot';
    _checkinProofUploadState.note = '';
    _checkinProofUploadState.reportContext = null;
    _checkinProofUploadState.retrySignature = null;
    var noteInput = document.getElementById('unified-report-note');
    if (noteInput) noteInput.value = '';
    _checkinProofUploadState.checkingFiles = false;
    _checkinProofUploadState.selectionGeneration += 1;
    var input = document.getElementById('checkin-proof-file-input');
    if (input) {
        input.value = '';
        if (input.dataset.mediaAccept) input.accept = input.dataset.mediaAccept;
    }
    _setCheckinProofAlert('');
    _setCheckinProofStatus('', '');
    _renderCheckinProofPreviews();
    _syncCheckinProofControls();
}

function _resetCheckinProofSubmissionMode() {
    _checkinProofUploadState.submissionMode = 'standard';
    _checkinProofUploadState.catchupRequested = false;
}

function openCheckinProofUploadModal(appId, options) {
    var safeAppId = Number(appId || 0);
    if (isScreenshotProofUploadPending(safeAppId)) return false;
    if (typeof window.openReportModal === 'function') {
        return window.openReportModal(safeAppId, '', options || null);
    }
    return false;
}

function closeCheckinProofUploadModal(event) {
    if (typeof window.closeReportModal === 'function') {
        window.closeReportModal(event);
    }
}

function _setCheckinProofBackgroundCard(appId, isPending) {
    var safeAppId = Number(appId || 0);
    if (safeAppId <= 0) return;
    if (isPending) _checkinProofPendingAppIds[safeAppId] = true;
    else delete _checkinProofPendingAppIds[safeAppId];
    if (typeof renderTests === 'function') renderTests(true);
}

function isScreenshotProofUploadPending(appId) {
    var pending = _checkinProofPendingAppIds[Number(appId || 0)];
    return !!pending && (pending === true || _isCheckinProofContextCurrent(pending));
}

function isReportConfirmationPending(appId) {
    var job = _checkinProofPendingAppIds[Number(appId || 0)];
    return !!(job && job.checkingReceipt && isScreenshotProofUploadPending(appId));
}

function chooseCheckinProofFile(source) {
    if (_checkinProofUploadState.checkingFiles) return;
    var input = document.getElementById('checkin-proof-file-input');
    if (!input) return;
    if (!input.dataset.mediaAccept) input.dataset.mediaAccept = input.accept;
    input.oncancel = function() { input.accept = input.dataset.mediaAccept; };
    // An explicit Files retry requests the system document picker. Selection
    // and server validation still enforce the same media types and limits.
    input.accept = source === 'files' ? '*/*' : input.dataset.mediaAccept;
    // Keep native picker activation in the original tap, before any async work.
    if (typeof input.showPicker === 'function') {
        try { input.showPicker(); return; }
        catch (error) { /* Older hosts can still support the click path. */ }
    }
    try { input.click(); }
    catch (error) {
        console.warn('Report file picker failed:', error && error.name || 'unknown');
        var message = window.t('report_picker_unavailable', {}, lang);
        _setCheckinProofAlert(message);
        if (typeof showToast === 'function') showToast(message);
    }
}

function _checkinProofMetadataFingerprint(file) {
    return 'meta:' + [
        String(file && file.name || ''),
        String(Number(file && file.size || 0)),
        String(Number(file && file.lastModified || 0)),
        String(file && file.type || '').toLowerCase(),
    ].join('|');
}

async function _checkinProofFileFingerprint(file) {
    // Avoid allocating a 50MB ArrayBuffer in a small Android WebView. The
    // server streams and hashes all video bytes authoritatively before upload.
    if (file && file.type.indexOf('video/') === 0 && file.size > 5 * 1024 * 1024) return _checkinProofMetadataFingerprint(file);
    if (
        window.crypto && window.crypto.subtle &&
        typeof window.crypto.subtle.digest === 'function' &&
        file && typeof file.arrayBuffer === 'function'
    ) {
        var fingerprintTimeout;
        try {
            var digest = await Promise.race([
                (async function() { return window.crypto.subtle.digest('SHA-256', await file.arrayBuffer()); })(),
                new Promise(function(resolve, reject) {
                    fingerprintTimeout = setTimeout(function() { reject(new Error('fingerprint_timeout')); }, 10000);
                }),
            ]);
            return 'sha256:' + Array.from(new Uint8Array(digest)).map(function(value) {
                return value.toString(16).padStart(2, '0');
            }).join('');
        } catch (error) {}
        finally { clearTimeout(fingerprintTimeout); }
    }
    // Older WebViews still get a cheap best-effort guard. The backend remains
    // authoritative and computes SHA-256 from the uploaded bytes.
    return _checkinProofMetadataFingerprint(file);
}

async function handleCheckinProofFileSelected(event) {
    var pickerInput = document.getElementById('checkin-proof-file-input');
    if (pickerInput && pickerInput.dataset.mediaAccept) pickerInput.accept = pickerInput.dataset.mediaAccept;
    if (_checkinProofUploadState.checkingFiles) {
        if (event && event.target) event.target.value = '';
        return;
    }
    var selected = Array.from(event && event.target && event.target.files || []);
    if (!selected.length) return;
    var allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm', 'video/quicktime'];
    _checkinProofUploadState.checkingFiles = true;
    var selectionGeneration = _checkinProofUploadState.selectionGeneration;
    _setCheckinProofAlert('');
    _syncCheckinProofControls();
    var known = new Set(_checkinProofUploadState.fingerprints || []);
    var duplicateCount = 0;
    var excessCount = 0, invalidCount = 0, oversizedCount = 0, dimensionsCount = 0, unreadableCount = 0, addedCount = 0;
    try {
        // Sequential hashing keeps peak memory small on budget Android devices.
        for (var selectedIndex = 0; selectedIndex < selected.length; selectedIndex += 1) {
            if (_checkinProofUploadState.files.length >= CHECKIN_PROOF_MAX_FILES) {
                excessCount = selected.length - selectedIndex;
                break;
            }
            var selectedFile = selected[selectedIndex];
            var type = String(selectedFile.type || '').toLowerCase();
            if (Number(selectedFile.size || 0) <= 0 || allowedTypes.indexOf(type) === -1) { invalidCount++; continue; }
            if (Number(selectedFile.size || 0) > (type.indexOf('video/') === 0 ? 50 : 5) * 1024 * 1024) { oversizedCount++; continue; }
            if (type.indexOf('image/') === 0) {
                // Android gallery/cloud providers may invalidate the original File
                // after the picker closes. Keep exact bytes for the queue and retry.
                try { selectedFile = await _snapshotCheckinProofImage(selectedFile); }
                catch (error) {
                    if (selectionGeneration !== _checkinProofUploadState.selectionGeneration) return;
                    unreadableCount++; continue;
                }
                if (selectionGeneration !== _checkinProofUploadState.selectionGeneration) return;
                var imageValid = await _checkinProofImageDimensionsValid(selectedFile);
                if (selectionGeneration !== _checkinProofUploadState.selectionGeneration) return;
                if (imageValid === false) { dimensionsCount++; continue; }
            }
            var fingerprint = await _checkinProofFileFingerprint(selectedFile);
            if (selectionGeneration !== _checkinProofUploadState.selectionGeneration) return;
            if (known.has(fingerprint)) {
                duplicateCount += 1;
                continue;
            }
            known.add(fingerprint);
            _checkinProofUploadState.files.push(selectedFile);
            _checkinProofUploadState.fingerprints.push(fingerprint);
            _checkinProofUploadState.previewUrls.push(URL.createObjectURL(selectedFile));
            addedCount++;
        }
    } finally {
        if (selectionGeneration !== _checkinProofUploadState.selectionGeneration) return;
        _checkinProofUploadState.checkingFiles = false;
        if (event.target) event.target.value = '';
        _renderCheckinProofPreviews();
        _refreshCheckinProofReuse();
        _updateCheckinProofFileStatus();
        var warnings = [];
        if (excessCount) warnings.push(window.t('checkinProofExtraSkipped', { added: addedCount, count: excessCount, max: CHECKIN_PROOF_MAX_FILES }, lang));
        if (duplicateCount) warnings.push(window.t('checkinProofDuplicateSelected', { count: duplicateCount }, lang));
        if (invalidCount) warnings.push(window.t('invalid_image_type', {}, lang));
        if (oversizedCount) warnings.push(typeof reportCopy === 'function' ? reportCopy('videoLimit') : window.t('file_too_large', {}, lang));
        if (dimensionsCount) warnings.push(window.t('image_dimensions_invalid', {}, lang));
        if (unreadableCount) warnings.push(window.t('report_media_read_failed', {}, lang));
        if (_checkinProofHasInvalidFiles()) warnings.push(window.t('checkinProofUsedFilesHint', {}, lang));
        if (warnings.length) {
            _setCheckinProofAlert(warnings.join(' '), unreadableCount > 0);
            if ((excessCount || invalidCount || oversizedCount || dimensionsCount || unreadableCount) && typeof showToast === 'function') showToast(warnings.join(' '));
        }
        _syncCheckinProofControls();
    }
    if (tg && tg.HapticFeedback) tg.HapticFeedback.selectionChanged();
}

async function _refreshCheckinProofReuse() {
    var state = _checkinProofUploadState;
    if (!state.files.length || !state.expectedDay || !state.expectedStart) return;
    var files = state.files.slice(), fingerprints = state.fingerprints.slice();
    var generation = state.selectionGeneration;
    var sequence = state.repeatCheckSequence = (state.repeatCheckSequence || 0) + 1;
    var actor = String(typeof userId === 'undefined' ? '' : userId);
    var controller = typeof AbortController === 'function' ? new AbortController() : null;
    var timeout = controller ? setTimeout(function() { controller.abort(); }, 8000) : null;
    try {
        var response = await fetch(API_BASE + '/testing/' + state.progressId + '/checkin-proof/media-check', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            signal: controller ? controller.signal : undefined,
            body: JSON.stringify({
                init_data: typeof getTelegramInitDataRaw === 'function' ? getTelegramInitDataRaw() : String((tg && tg.initData) || ''),
                open_token: typeof _getCheckinOpenToken === 'function' ? _getCheckinOpenToken(state.appId) : '',
                expected_day: state.expectedDay, expected_run: state.expectedRun, expected_start: state.expectedStart,
                catchup_only: state.submissionMode === 'buffer_catchup',
                files: files.map(function(file, index) { return {
                    hash: /^sha256:[a-f0-9]{64}$/.test(fingerprints[index]) ? fingerprints[index].slice(7) : '',
                    name: String(file.name || '').slice(0, 255), last_modified: Number(file.lastModified || 0),
                }; }),
            }),
        });
        if (!response.ok) return; // An advisory lookup never prevents sending.
        var result = await response.json();
        if (result.status !== 'success' || generation !== state.selectionGeneration || sequence !== state.repeatCheckSequence
            || actor !== String(typeof userId === 'undefined' ? '' : userId)
            || files.some(function(file, index) { return state.files[index] !== file; }) || files.length !== state.files.length) return;
        state.repeatWarnings = {};
        (result.warnings || []).forEach(function(item) {
            if (Number.isInteger(item.index) && item.index >= 0 && item.index < fingerprints.length && Number(item.testing_day) > 0)
                state.repeatWarnings[fingerprints[item.index]] = Number(item.testing_day);
        });
        _renderCheckinProofPreviews();
    } catch (_) { /* Upload recomputes the match even if this optional lookup fails. */ }
    finally { if (timeout) clearTimeout(timeout); }
}

async function _snapshotCheckinProofImage(file) {
    var deadline = Date.now() + 30000;
    function snapshot(bytes) {
        if (Date.now() >= deadline) throw new DOMException('Image read timed out', 'TimeoutError');
        if (!bytes || bytes.byteLength !== file.size) throw new Error('report_media_read_failed');
        return new File([bytes], file.name, { type: file.type, lastModified: file.lastModified });
    }
    var modernError = 'unavailable', modernTimer;
    if (typeof file.arrayBuffer === 'function') {
        try {
            var bytes = await Promise.race([
                file.arrayBuffer(),
                new Promise(function(resolve, reject) {
                    modernTimer = setTimeout(function() { reject(new DOMException('Image read timed out', 'TimeoutError')); }, 15000);
                }),
            ]);
            return snapshot(bytes);
        } catch (error) { modernError = error && error.name || 'Error'; }
        finally { clearTimeout(modernTimer); }
    }
    return new Promise(function(resolve, reject) {
        var reader = new FileReader(), settled = false;
        var timer = setTimeout(function() {
            fail(new DOMException('Image read timed out', 'TimeoutError'));
            try { reader.abort(); } catch (error) {}
        }, Math.max(0, Math.min(15000, deadline - Date.now())));
        function fail(error) {
            if (settled) return;
            settled = true; clearTimeout(timer);
            console.warn('Report image read failed:', { array_buffer_error: modernError,
                file_reader_error: error && error.name || 'Error', size: Number(file.size), type: file.type });
            reject(error);
        }
        reader.onload = function() {
            if (settled) return;
            clearTimeout(timer);
            try {
                var copy = snapshot(reader.result);
                settled = true; resolve(copy);
            } catch (error) { fail(error); }
        };
        reader.onerror = function() { fail(reader.error || new Error('report_media_read_failed')); };
        reader.onabort = function() { fail(new DOMException('Image read cancelled', 'AbortError')); };
        if (Date.now() >= deadline) { fail(new DOMException('Image read timed out', 'TimeoutError')); return; }
        try { reader.readAsArrayBuffer(file); }
        catch (error) { fail(error); }
    });
}

function _checkinProofImageDimensionsValid(file) {
    return new Promise(function(resolve) {
        var image = new Image(), url = URL.createObjectURL(file);
        var timer = setTimeout(function() { finish(null); }, 10000);
        var settled = false;
        function finish(valid) {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            image.onload = image.onerror = null;
            URL.revokeObjectURL(url);
            resolve(valid);
        }
        image.onload = function() {
            var width = image.naturalWidth, height = image.naturalHeight;
            finish(width > 0 && height > 0 && width + height <= 10000 && Math.max(width, height) <= 20 * Math.min(width, height));
        };
        // A WebView decoder failure/timeout says nothing about dimensions.
        // The server independently validates the actual image headers.
        image.onerror = function() { finish(null); };
        image.src = url;
    });
}

function removeCheckinProofFile(index) {
    var safeIndex = Number(index);
    if (!Number.isInteger(safeIndex) || safeIndex < 0 || safeIndex >= _checkinProofUploadState.files.length) return;
    var url = _checkinProofUploadState.previewUrls[safeIndex];
    try { if (url) URL.revokeObjectURL(url); } catch (error) {}
    _checkinProofUploadState.files.splice(safeIndex, 1);
    _checkinProofUploadState.previewUrls.splice(safeIndex, 1);
    _checkinProofUploadState.fingerprints.splice(safeIndex, 1);
    _checkinProofRetryDrafts.delete(_proofDraftKey(_checkinProofUploadState.progressId, _checkinProofUploadState.submissionMode));
    _setCheckinProofAlert(_checkinProofHasInvalidFiles() ? window.t('checkinProofUsedFilesHint', {}, lang) : '');
    _renderCheckinProofPreviews();
    _refreshCheckinProofReuse();
    _updateCheckinProofFileStatus();
    _syncCheckinProofControls();
}

function _checkinProofErrorMessage(result) {
    if (result && /^report_image_/.test(result.code || '')) return window.t(result.code, {}, lang);
    if (result && result.code === 'telegram_rate_limited') {
        return window.t('telegram_rate_limited', { seconds: Math.max(1, Math.ceil(Number((result.details || {}).retry_after) || 1)) }, lang);
    }
    if (typeof reportErrorCopy === 'function' && result && reportErrorCopy(result.code)) return reportErrorCopy(result.code);
    var code = result && (result.code || result.detail);
    if (code === 'network_error') return window.t('networkError', {}, lang);
    if (code === 'checkin_already_proved') return window.t('checkinProofAlreadyReceived', {}, lang);
    if (code === 'proof_attach_incomplete') return window.t('checkinProofAttachIncomplete', {}, lang);
    if (code === 'catchup_proof_attach_incomplete') return window.t('checkinProofAttachIncomplete', {}, lang);
    if (code === 'catchup_control_day_blocked') return window.t('catchupTesterOfficialNote', {}, lang);
    if (code === 'catchup_request_not_found') return window.t('catchupTesterRequestUnavailable', {}, lang);
    if (code === 'catchup_buffer_only') return window.t('catchupTesterBufferOnly', {}, lang);
    if (typeof window.resolveApiMessage === 'function') return window.resolveApiMessage(result || {}, 'checkinProofUploadFailed', lang);
    return window.t('checkinProofUploadFailed', {}, lang);
}

function _applyScreenshotCheckinResult(appId, result, screenshotCount) {
    var checkin = result && result.checkin ? result.checkin : {};
    var safeCount = Number(screenshotCount || (result && result.proof && result.proof.media_count) || 1);
    if (safeCount >= 3) {
        checkin.screenshot_count = safeCount;
        // The server amount also includes overtime and can legitimately be
        // zero on a replay or a failed award. Never fabricate a higher reward.
    }
    var test = _checkinProofTest(appId);
    var wasFirstCheckin = Number(test && test.checkins_count || 0) <= 0 || String(test && test.status || '') === 'new';
    if (test) {
        if (typeof rememberConfirmedTestCheckin === 'function') rememberConfirmedTestCheckin(test);
        delete _checkinProofPendingAppIds[Number(appId || 0)];
        test.status = 'done';
        test.last_check_date = checkin.last_check_date || (typeof getLocalDate === 'function' ? getLocalDate() : '');
        test.checkins_count = Math.max(0, Number(checkin.checkins_count || test.checkins_count || 0));
        test.skips_count = Math.max(0, Number(checkin.skips_count || 0));
        test.daily_timeline = checkin.daily_timeline || test.daily_timeline || '';
        if (Number(checkin.testing_day || 0) > 0) test.testing_days = Number(checkin.testing_day);
        if (typeof window.recomputeLocalTestState === 'function') {
            try { window.recomputeLocalTestState(test); } catch (error) {}
        }
    }
    // Apply the confirmed state now, before animations, rewards or a slow refresh.
    if (typeof renderTests === 'function') renderTests(true);
    if (typeof setTestsCache === 'function' && typeof myTests !== 'undefined') {
        setTestsCache({ tests: myTests, incoming_offers: incomingOffers, ts: Date.now() });
    }
    setTimeout(function() {
        if (typeof loadTasks === 'function') loadTasks(true).catch(function() {});
        if (typeof loadProjects === 'function') loadProjects(true).catch(function() {});
    }, 250);
    if (wasFirstCheckin && !checkin.already_checked_today && typeof markDefaultGroupJoined === 'function') {
        markDefaultGroupJoined({ silent: true, rerender: false });
    }
    if ((!checkin.already_checked_today || Number(checkin.screenshot_boost_earned || 0) > 0 || Number(checkin.earned_contribution || 0) > 0)
        && typeof showCheckinRewardToasts === 'function') showCheckinRewardToasts(checkin);
    if (typeof setFirstDayScreenshotVisible === 'function') setFirstDayScreenshotVisible(appId, false);
    if (typeof setTimerReadyForConfirm === 'function') setTimerReadyForConfirm(appId, false, false, '');
    if (typeof clearActiveTimerForApp === 'function') clearActiveTimerForApp(appId);
    if (typeof refreshOpenModals === 'function') refreshOpenModals();
}

function _applyBufferCatchupProofResult(appId, result) {
    var test = _checkinProofTest(appId);
    var catchup = result && result.catchup ? result.catchup : {};
    var missedDay = Number(catchup.missed_testing_day || 0);
    if (test && Array.isArray(test.control_proof_catchups)) {
        test.control_proof_catchups = test.control_proof_catchups.filter(function(item) {
            return Number(item && item.missed_testing_day || 0) !== missedDay;
        });
    }
    delete _checkinProofPendingAppIds[Number(appId || 0)];
    if (typeof setTestsCache === 'function' && typeof myTests !== 'undefined') {
        setTestsCache({ tests: myTests, incoming_offers: incomingOffers, ts: Date.now() });
    }
    if (typeof renderTests === 'function') renderTests(true);
    if (typeof refreshOpenModals === 'function') refreshOpenModals();
    if (typeof showToast === 'function') showToast(window.t('catchupTesterSent', {}, lang)+(result.contribution&&result.contribution.points>0?'\n'+window.t('mkContributionEarned',{n:result.contribution.points},lang):''));
    setTimeout(function() {
        if (typeof loadTasks === 'function') loadTasks(true).catch(function() {});
        if (typeof loadProjects === 'function') loadProjects(true).catch(function() {});
    }, 250);
}

async function _readReportReceipt(job) {
    if (!job || !_isCheckinProofContextCurrent(job)) return null;
    var controller = new AbortController();
    var timer = setTimeout(function() { controller.abort(); }, 8000);
    try {
        var response = await fetch(API_BASE + '/testing/' + job.progressId + '/checkin-proof/report-status', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store', signal: controller.signal,
            body: JSON.stringify({ init_data: job.initData, idempotency_key: job.idempotencyKey,
                app_id: job.appId, report_kind: job.reportKind || 'screenshot', expected_day: job.expectedDay,
                expected_run: job.expectedRun, expected_start: job.expectedStart }),
        });
        if (!response.ok) return null;
        var receipt = await response.json();
        return receipt && receipt.status === 'success' && ['attached', 'orphaned', 'processing', 'staged', 'ready_to_retry', 'unknown'].indexOf(receipt.report_state) >= 0 ? receipt : null;
    } catch (_) { return null; }
    finally { clearTimeout(timer); }
}

async function _waitForReportReceipt(job) {
    var receipt;
    for (var attempt = 0; attempt < 16; attempt++) {
        receipt = await _readReportReceipt(job);
        if (!_isCheckinProofContextCurrent(job) || !receipt
            || ['processing', 'staged'].indexOf(receipt.report_state) < 0) return receipt;
        if (attempt < 15) await new Promise(function(resolve) { setTimeout(resolve, 2000); });
    }
    return receipt;
}

function _finishRecoveredReport(job, receipt) {
    if (!receipt || ['attached', 'orphaned'].indexOf(receipt.report_state) < 0 || !_isCheckinProofContextCurrent(job)) return false;
    _checkinProofRetryDrafts.delete(job.draftKey || _proofDraftKey(job.progressId, job.submissionMode));
    _clearCheckinProofKey(job.progressId);
    _releaseCheckinProofJob(job);
    try {
        if (receipt.daily_confirmed && job.submissionMode !== 'buffer_catchup') {
            var test = _checkinProofTest(job.appId);
            _applyScreenshotCheckinResult(job.appId, { proof: receipt.proof,
                checkin: { already_checked_today: true, earned_bust: 0, earned_karma: 0,
                    skips_count: Number(test && test.skips_count || 0) } }, 0);
        } else {
            if (typeof renderTests === 'function') renderTests(true);
            if (typeof loadTasks === 'function') loadTasks(true).catch(function() {});
        }
    } catch (error) {
        // Receipt is definitive even if updating the local UI fails.
        console.error('Screenshot proof recovered; local UI update failed:', error);
        try { if (typeof renderTests === 'function') renderTests(true); } catch (_) {}
        if (typeof showToast === 'function') showToast(window.t('checkinProofSavedRefreshing', {}, lang));
        setTimeout(function() { if (typeof loadTasks === 'function') loadTasks(true).catch(function() {}); }, 150);
    }
    return true;
}

async function _postCheckinProofScreenshot(url, form, onProgress, job) {
    function invalidResponse(status) {
        return { status: 'error', code: status === 413 ? 'file_too_large' : 'report_server_response_invalid' };
    }
    // Replay the SAME UUID and files, once. The endpoint resolves the existing
    // proof first and uses the same-day check-in winner to prevent double credit.
    for (var attempt = 0; attempt < 2; attempt += 1) {
        if (attempt && job) {
            var receipt = await _waitForReportReceipt(job);
            if (receipt && ['attached', 'orphaned'].indexOf(receipt.report_state) >= 0) return { recoveredReceipt: receipt };
            if (!receipt || ['processing', 'staged'].indexOf(receipt.report_state) >= 0) {
                throw { isApiError: true, retryable: true, payload: { code: 'report_confirmation_pending' } };
            }
        }
        var response;
        var result;
        try {
            if (typeof XMLHttpRequest !== 'undefined' && typeof onProgress === 'function') {
                var sent = await new Promise(function(resolve, reject) {
                    var xhr = new XMLHttpRequest(); xhr.open('POST', url); xhr.timeout = 15 * 60 * 1000;
                    xhr.upload.onprogress = function(event) { if (event.lengthComputable) onProgress(Math.min(99, Math.round(event.loaded * 100 / event.total))); };
                    xhr.onerror = function() { reject(new Error('network_error')); };
                    xhr.ontimeout = function() { reject(new Error('report_upload_timeout')); };
                    xhr.onload = function() {
                        var payload;
                        try { payload = JSON.parse(xhr.responseText); }
                        catch (e) { payload = invalidResponse(xhr.status); }
                        resolve({ response: { ok: xhr.status >= 200 && xhr.status < 300, status: xhr.status, headers: { get: function(name) { return xhr.getResponseHeader(name); } } }, result: payload });
                    };
                    xhr.send(form);
                });
                response = sent.response; result = sent.result;
            } else {
                response = await fetch(url, { method: 'POST', body: form });
                try { result = await response.json(); }
                catch (error) { result = invalidResponse(response.status); }
            }
        } catch (error) {
            if (attempt === 1) throw error;
            await new Promise(function(resolve) { setTimeout(resolve, 1000); });
            continue;
        }
        if (!result || typeof result !== 'object' || Array.isArray(result)
            || (!result.code && result.status !== 'success')
            || (result.status === 'success' && (!result.proof || typeof result.proof !== 'object'
                || (result.proof.state !== 'attached' && !result.report_only)))) result = invalidResponse(response.status);
        var unavailableSchema = result && ['proof_media_items_storage_not_ready', 'proof_content_hash_storage_not_ready'].indexOf(result.code) !== -1;
        var retryable = !unavailableSchema && ((response.ok && result && result.code === 'report_server_response_invalid')
            || [408, 425, 429, 500, 502, 503, 504].indexOf(response.status) !== -1
            || !!(result && result.details && result.details.retryable === true));
        var retryAutomatically = retryable;
        var retryDelay = 1000;
        var retryAfter = response.headers && response.headers.get('Retry-After');
        if (retryAfter) {
            var waitMs = /^\d+(?:\.\d+)?$/.test(retryAfter.trim())
                ? Number(retryAfter) * 1000 : Date.parse(retryAfter) - Date.now();
            if (Number.isFinite(waitMs)) {
                retryDelay = Math.max(retryDelay, waitMs);
                // A long wait prevents an automatic replay, not draft retention.
                if (retryDelay > 30000) retryAutomatically = false;
            }
        }
        if (attempt === 0 && retryAutomatically) {
            await new Promise(function(resolve) { setTimeout(resolve, retryDelay); });
            continue;
        }
        return { response: response, result: result, retryable: retryable };
    }
}

async function _reconcileUnconfirmedReport(job) {
    try {
        var unconfirmedReads = 0;
        while (_checkinProofPendingAppIds[job.appId] === job && _isCheckinProofContextCurrent(job)) {
            var receipt = await _readReportReceipt(job);
            if (_checkinProofPendingAppIds[job.appId] !== job || !_isCheckinProofContextCurrent(job)) return;
            if (_finishRecoveredReport(job, receipt)) return;
            var test = _checkinProofTest(job.appId);
            if (test.status === 'done' && job.submissionMode === 'standard'
                && !job.catchupRequested && job.reportKind === 'screenshot') {
                _checkinProofRetryDrafts.delete(job.draftKey);
                _clearCheckinProofKey(job.progressId);
                return;
            }
            if (receipt && receipt.report_state === 'ready_to_retry') break;
            // Only missing confirmations count against the wait budget.
            // An explicit processing response means the server still owns the job.
            var processing = receipt && ['processing', 'staged'].indexOf(receipt.report_state) >= 0;
            unconfirmedReads = processing ? 0 : unconfirmedReads + 1;
            if (unconfirmedReads >= 12) break;
            await new Promise(function(resolve) { setTimeout(resolve, 5000); });
        }
        if (_checkinProofPendingAppIds[job.appId] === job && _isCheckinProofContextCurrent(job)
            && typeof showToast === 'function') {
            showToast(window.t('checkinProofConfirmationPending', {}, lang), 5000);
        }
    } finally {
        if (_checkinProofPendingAppIds[job.appId] === job) {
            _releaseCheckinProofJob(job);
            if (typeof renderTests === 'function') renderTests(true);
        }
    }
}

async function _runCheckinProofUploadJob(job) {
    var confirmedResult = null;
    var confirmsDailyCheckin = false;
    var draftKey = job.draftKey || _proofDraftKey(job.progressId, job.submissionMode);
    try {
        if (!_isCheckinProofContextCurrent(job)) { _releaseCheckinProofJob(job); return; }
        var openToken = typeof _getCheckinOpenToken === 'function' ? _getCheckinOpenToken(job.appId) : '';
        if (!openToken && typeof _requestCheckinOpenToken === 'function') {
            try {
                var tokenPayload = await _requestCheckinOpenToken(job.appId);
                if (tokenPayload && tokenPayload.token) openToken = String(tokenPayload.token);
            } catch (error) {}
        }
        if (!_isCheckinProofContextCurrent(job)) { _releaseCheckinProofJob(job); return; }
        var form = new FormData();
        form.append('init_data', job.initData || (typeof getTelegramInitDataRaw === 'function' ? getTelegramInitDataRaw() : String((tg && tg.initData) || '')));
        form.append('open_token', String(openToken || ''));
        form.append('idempotency_key', job.idempotencyKey);
        form.append('report_kind', job.reportKind || 'screenshot');
        form.append('report_text', job.note || '');
        form.append('expected_day', String(job.expectedDay || 0));
        form.append('expected_run', String(job.expectedRun || 1));
        form.append('expected_start', job.expectedStart || '');
        form.append('source_metadata', JSON.stringify(job.files.map(function(file) { return { last_modified: Number(file.lastModified || 0) }; })));
        form.append('catchup_request_id', String(job.catchupRequestId || 0));
        if (job.submissionMode === 'buffer_catchup') form.append('catchup_only', 'true');
        job.files.forEach(function(file, index) {
            form.append('files', file, file.name || ('checkin-proof-' + (index + 1)));
        });
        var sent = await _postCheckinProofScreenshot(API_BASE + '/testing/' + job.progressId + '/checkin-proof/report', form, function(percent) {
            if (!_isCheckinProofContextCurrent(job)) return;
            var card = document.getElementById('test-card-' + job.appId);
            var label = card && card.querySelector('.screenshot-proof-upload-pending__status > span:last-child');
            if (!label && card) label = card.querySelector('.test-screenshot-proof-upload-status');
            if (label) label.textContent = reportCopy(percent >= 99 ? 'processing' : 'progress', { percent: percent });
            job.uploadPercent = percent;
        }, job);
        if (sent.recoveredReceipt) { if (!_finishRecoveredReport(job, sent.recoveredReceipt)) _releaseCheckinProofJob(job); return; }
        var response = sent.response;
        var result = sent.result;
        if (!_isCheckinProofContextCurrent(job)) {
            _releaseCheckinProofJob(job);
            if (typeof renderTests === 'function') renderTests(true);
            return;
        }
        var bufferOnly = job.submissionMode === 'buffer_catchup' || result && (result.buffer_catchup_only === true || result.catchup_only === true);
        if (!response.ok || !result || result.status !== 'success' || !result.proof || (result.proof.state !== 'attached' && !result.report_only)) {
            var code = result && result.code;
            if (code === 'checkin_already_proved') {
                _checkinProofRetryDrafts.delete(draftKey);
                _clearCheckinProofKey(job.progressId);
                confirmedResult = { checkin: { already_checked_today: true } };
                confirmsDailyCheckin = !bufferOnly;
                if (confirmsDailyCheckin) _applyScreenshotCheckinResult(job.appId, confirmedResult, 0);
                else _setCheckinProofBackgroundCard(job.appId, false);
                if (typeof showToast === 'function') showToast(window.t('checkinProofAlreadyReceived', {}, lang));
                setTimeout(function() { if (typeof loadTasks === 'function') loadTasks(true).catch(function() {}); }, 150);
                return;
            }
            if (code === 'proof_source_conflict' || code === 'invalid_idempotency_key') _clearCheckinProofKey(job.progressId);
            if (['open_required', 'open_invalid', 'open_mismatch', 'open_expired', 'day_boundary_moved'].indexOf(code) !== -1
                && typeof invalidateCheckinOpenToken === 'function') invalidateCheckinOpenToken(job.appId);
            throw { isApiError: true, retryable: sent.retryable, uncertain: response.status >= 500 && sent.retryable,
                payload: result || { code: 'checkinProofUploadFailed' } };
        }
        confirmedResult = result;
        _checkinProofRetryDrafts.delete(draftKey);
        _clearCheckinProofKey(job.progressId);
        confirmsDailyCheckin = !bufferOnly && (!result.report_only || !!(result.checkin && result.checkin.already_checked_today));
        if (bufferOnly) {
            _applyBufferCatchupProofResult(job.appId, result);
        } else if (result.report_only) {
            if (confirmsDailyCheckin) {
                _applyScreenshotCheckinResult(job.appId, result, 0);
            } else _setCheckinProofBackgroundCard(job.appId, false);
            if (typeof showToast === 'function') showToast(typeof lang !== 'undefined' && lang === 'ru' ? 'Отчёт отправлен разработчику' : 'Report sent to the developer');
        } else {
            _applyScreenshotCheckinResult(job.appId, result, job.files ? job.files.filter(function(file) { return file.type.indexOf('image/') === 0; }).length : 0);
        }
        if(result.contribution&&result.contribution.points>0){window.dispatchEvent(new CustomEvent('contribution:earned',{detail:result.contribution}));if(typeof loadProjects==='function')loadProjects({background:true}).catch(function(){});}
        if (tg && tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
    } catch (error) {
        if (!_isCheckinProofContextCurrent(job)) {
            _releaseCheckinProofJob(job);
            if (typeof renderTests === 'function') renderTests(true);
            return;
        }
        if (confirmedResult) {
            // The server has confirmed attachment. A local rendering/haptics
            // error must not tell the tester to select and send the files again.
            console.error('Screenshot proof saved; local UI update failed:', error);
            _releaseCheckinProofJob(job);
            var savedTest = _checkinProofTest(job.appId);
            if (savedTest && confirmsDailyCheckin) {
                savedTest.status = 'done';
                savedTest.last_check_date = (confirmedResult.checkin || {}).last_check_date || savedTest.last_check_date;
                if (typeof rememberConfirmedTestCheckin === 'function') rememberConfirmedTestCheckin(savedTest);
            }
            try { if (typeof renderTests === 'function') renderTests(true); } catch (uiError) {}
            if (typeof showToast === 'function') showToast(window.t('checkinProofSavedRefreshing', {}, lang));
            setTimeout(function() { if (typeof loadTasks === 'function') loadTasks(true).catch(function() {}); }, 150);
            return;
        }
        var payload = error && error.isApiError ? error.payload : { code: error && error.message === 'report_upload_timeout' ? 'report_upload_timeout' : 'network_error' };
        var ambiguous = !(error && error.isApiError) || error.uncertain || ['report_upload_failed', 'report_server_response_invalid',
            'report_confirmation_pending', 'proof_attach_incomplete', 'network_error', 'report_upload_timeout'].indexOf(payload.code) >= 0;
        if (['duplicate_screenshot_in_run', 'duplicate_screenshot_selected', 'report_image_unreadable'].indexOf(payload.code) >= 0) {
            var indices = payload.details && (payload.details.duplicate_indices || payload.details.invalid_indices);
            // Older servers cannot identify an album member. Never mark good
            // files as used on a guess; a one-file request is unambiguous.
            if (!Array.isArray(indices) || !indices.length) indices = job.files.length === 1 ? [0] : [];
            job.invalidFingerprints = indices.filter(function(index) {
                return Number.isInteger(index) && index >= 0 && index < job.files.length;
            }).map(function(index) { return (job.fingerprints || [])[index] || _checkinProofMetadataFingerprint(job.files[index]); });
            job.invalidFileReason = payload.code;
        }
        var retryable = !(error && error.isApiError) || (error && error.retryable === true) || payload.code === 'proof_attach_incomplete'
            || payload.code === 'network_error' || (payload.details && payload.details.retryable === true);
        if ((retryable || ['duplicate_screenshot_in_run', 'duplicate_screenshot_selected', 'report_image_unreadable', 'report_image_processing_failed', 'report_description_too_short', 'report_storage_unavailable', 'catchup_request_changed'].indexOf(payload.code) >= 0)
            && draftKey === _proofDraftKey(job.progressId, job.submissionMode)) {
            // Bounded memory even if many different projects fail offline.
            if (_checkinProofRetryDrafts.size >= 5) _checkinProofRetryDrafts.delete(_checkinProofRetryDrafts.keys().next().value);
            _checkinProofRetryDrafts.set(draftKey, job);
        } else {
            _checkinProofRetryDrafts.delete(draftKey);
        }
        if (ambiguous) {
            job.checkingReceipt = true;
            if (typeof renderTests === 'function') renderTests(true);
            _reconcileUnconfirmedReport(job).catch(function(error) {
                console.warn('Report receipt check failed:', error);
            });
        } else {
            _setCheckinProofBackgroundCard(job.appId, false);
            if (typeof showToast === 'function') {
                var hint = _checkinProofRetryDrafts.has(draftKey)
                    ? '\n' + window.t('checkinProofBackgroundRetry', {}, lang) : '';
                showToast(_checkinProofErrorMessage(payload) + hint, 5000);
            }
            if (tg && tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('error');
        }
        setTimeout(function() { if (typeof loadTasks === 'function') loadTasks(true).catch(function() {}); }, 300);
    }
}

function _drainCheckinProofUploadQueue() {
    while (_checkinProofActiveJobs < CHECKIN_PROOF_UPLOAD_CONCURRENCY && _checkinProofUploadQueue.length) {
        var job = _checkinProofUploadQueue.shift();
        _checkinProofActiveJobs += 1;
        _runCheckinProofUploadJob(job).finally(function() {
            _checkinProofActiveJobs = Math.max(0, _checkinProofActiveJobs - 1);
            _drainCheckinProofUploadQueue();
        });
    }
}

function submitCheckinProofScreenshot() {
    if (typeof syncUnifiedReport === 'function') syncUnifiedReport();
    var submitButton = document.getElementById('checkin-proof-submit');
    if (submitButton && submitButton.disabled) return;
    if (_checkinProofHasInvalidFiles()) return;
    var appId = Number(_checkinProofUploadState.appId || 0);
    var progressId = Number(_checkinProofUploadState.progressId || 0);
    if (appId <= 0 || progressId <= 0 || isScreenshotProofUploadPending(appId)) return;
    var signature = JSON.stringify([_checkinProofUploadState.reportKind || 'screenshot', _checkinProofUploadState.note || '', _checkinProofUploadState.fingerprints]);
    if (_checkinProofUploadState.retrySignature && signature !== _checkinProofUploadState.retrySignature) {
        _checkinProofUploadState.idempotencyKey = _newCheckinProofUuid();
    }
    if (window.DeployStatus) Promise.resolve().then(function() {
        return window.DeployStatus.refresh();
    }).catch(function() {});
    var job = {
        appId: appId,
        actor: String(userId),
        viewDate: _checkinProofUploadState.viewDate || getLocalDate(),
        initData: typeof getTelegramInitDataRaw === 'function' ? getTelegramInitDataRaw() : String((tg && tg.initData) || ''),
        progressId: progressId,
        files: _checkinProofUploadState.files.slice(0, CHECKIN_PROOF_MAX_FILES),
        fingerprints: _checkinProofUploadState.fingerprints.slice(0, CHECKIN_PROOF_MAX_FILES),
        idempotencyKey: _checkinProofUploadState.idempotencyKey,
        submissionMode: _checkinProofUploadState.submissionMode,
        catchupRequested: _checkinProofUploadState.catchupRequested,
        reportKind: _checkinProofUploadState.reportKind || 'screenshot',
        note: _checkinProofUploadState.note || '',
        expectedDay: _checkinProofUploadState.expectedDay,
        expectedRun: _checkinProofUploadState.expectedRun,
        expectedStart: _checkinProofUploadState.expectedStart,
        catchupRequestId: _checkinProofUploadState.catchupRequestId,
        draftKey: _proofDraftKey(progressId, _checkinProofUploadState.submissionMode),
    };
    _checkinProofPendingAppIds[appId] = job;
    if (typeof renderTests === 'function') renderTests(true);
    _checkinProofUploadQueue.push(job);
    closeCheckinProofUploadModal();
    _drainCheckinProofUploadQueue();
}

window.isScreenshotProofUploadEnabled = isScreenshotProofUploadEnabled;
window.isInternalScreenshotProofUploadEnabled = isInternalScreenshotProofUploadEnabled;
window.tInternalCheckinCopy = tInternalCheckinCopy;
window.openCheckinProofUploadModal = openCheckinProofUploadModal;
window.closeCheckinProofUploadModal = closeCheckinProofUploadModal;
window.chooseCheckinProofFile = chooseCheckinProofFile;
window.handleCheckinProofFileSelected = handleCheckinProofFileSelected;
window.removeCheckinProofFile = removeCheckinProofFile;
window.submitCheckinProofScreenshot = submitCheckinProofScreenshot;
window.isScreenshotProofUploadPending = isScreenshotProofUploadPending;
window.isReportConfirmationPending = isReportConfirmationPending;
