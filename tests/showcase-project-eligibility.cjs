const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'C:/Users/moska/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');

const root = path.resolve(__dirname, '..');
const packageName = 'example.fixture.project';

async function verify(browser, language, width) {
    const page = await browser.newPage({ viewport: { width, height: 840 }, isMobile: true, hasTouch: true });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    try {
        await page.route('http://fixture.local/**', route => route.fulfill({ contentType: 'text/html', body: `
            <meta name="viewport" content="width=device-width, initial-scale=1">
            <button id="offer" onclick="createMutualOffer(42, 2, event)">Offer</button>
            <div id="project-select-modal"><h3></h3><div id="project-select-list"></div><div id="project-select-footer"></div></div>
            <div id="project-card-1479"></div><div id="archive-list" class="is-collapsed"><div id="archive-card-1479"></div></div>
            <div id="package-conflict-modal"><button onclick="openPackageConflictSupport()">Support</button></div>
            <button id="package-conflict-reopen-btn"></button><div id="package-error"></div><input id="app-package">
        ` }));
        await page.goto('http://fixture.local/');
        const scripts = ['i18n/ru.js', 'i18n/en.js', 'i18n/core.js', 'ui/ui-helpers.js', 'ui/ui-tests.js',
            'ui/ui-market.js', 'ui/ui-projects.js', 'js/app-api.js', 'js/app-actions.js', 'js/app-features.js'];
        for (const script of scripts) await page.addScriptTag({ path: path.join(root, script) });

        await page.evaluate(({ language, packageName }) => {
            window.lang = language;
            window.userId = 1;
            window.API_BASE = '/api';
            window.PROJECTS_FETCH_THROTTLE_MS = 30000;
            window._lastFetchTimes = { projects: Date.now() };
            window.tg = { openTelegramLink: url => supportLinks.push(url) };
            window.getTelegramInitDataRaw = () => 'signed-fixture';
            window.myProjectsLoadError = false;
            window.myTests = [];
            window.archivedProjects = [];
            window.getMarketCandidateByAppId = () => ({ name: 'Another project', owner_has_email: true });
            window.fetchBlockedOfferProjects = async () => ({});
            window.notices = [];
            window.supportLinks = [];
            window.showToast = value => notices.push(value);
            window.renderMutualFeed = () => {};
            window.openEditModal = (id, options) => { window.recruitment = { id, options }; };
            window.sendMutualOffer = async (target, owner, own) => { window.offerSent = [target, owner, own]; };
            window.fixtureProject = { id: 1479, name: 'Fixture <POS>', package: packageName,
                status: 'active', app_status: 'active', mode: 'bounty', limit_mutual: 0, limit_bounty: 3 };
            window.myProjects = [fixtureProject];
            window.loadProjects = async () => { throw new Error('Fresh project list should be reused'); };
        }, { language, packageName });

        await page.locator('#offer').click();
        await page.waitForSelector('#project-select-modal.active');
        assert.equal(await page.locator('#project-select-list .project-select-name').textContent(), 'Fixture <POS>');
        assert.equal(await page.locator('#project-select-list .project-select-reason').textContent(),
            await page.evaluate(() => window.t('offerOpenRecruitmentSettings', {}, lang)));
        assert.equal(await page.locator('.project-select-direct-btn').count(), 1);
        await page.locator('#project-select-list .project-select-item').click();
        assert.deepEqual(await page.evaluate(() => window.recruitment), { id: 1479, options: { focusRecruitment: 'mutual' } });
        assert.equal(await page.evaluate(() => window.offerSent), undefined);

        await page.evaluate(() => {
            window._projectsLoadedOnce = true;
            window._apiStart = () => {};
            window._apiEnd = () => {};
            window._showNonCriticalLoaderToast = () => {};
            window.setProjectsCache = () => { throw new Error('A degraded response cannot replace cache'); };
            window.fetchWithRetry = async () => ({ ok: true, json: async () => ({ stats_stale: true, projects: [] }) });
        });
        await page.evaluate(() => _loadProjectsImpl());
        assert.deepEqual(await page.evaluate(() => [myProjects.map(p => p.id), myProjectsLoadError]), [[1479], true]);

        await page.evaluate(() => {
            myProjects = [];
            _lastFetchTimes.projects = 0;
            window.loadProjects = (...args) => {
                window.projectRefreshArgs = args;
                return new Promise(resolve => {
                    window.completeProjectRefresh = () => {
                        myProjects = [{ ...fixtureProject, mode: 'hybrid', limit_mutual: 12 }];
                        myProjectsLoadError = false;
                        resolve();
                    };
                });
            };
        });
        await page.locator('#offer').click();
        await page.waitForFunction(() => !!window.completeProjectRefresh);
        assert.equal(await page.locator('#project-select-modal.active').count(), 0);
        assert.deepEqual(await page.evaluate(() => window.projectRefreshArgs), [true, true]);
        await page.evaluate(() => completeProjectRefresh());
        await page.waitForSelector('#project-select-modal.active');
        await page.locator('#project-select-list .project-select-item').click();
        await page.waitForFunction(() => window.offerSent);
        assert.deepEqual(await page.evaluate(() => window.offerSent), [42, 2, 1479]);

        await page.evaluate(packageName => {
            document.getElementById('app-package').value = 'https://play.google.com/store/apps/details?id=' + packageName;
            window.fetch = async (url, options) => {
                window.lastCheck = [url, JSON.parse(options.body)];
                const response = window.packageResponse;
                return { ok: response.status === 'ok', json: async () => response };
            };
            window.closeModal = () => {};
            window.switchTab = tab => { window.openedTab = tab; };
            window.loadProjects = async () => {};
            window.loadArchivedProjects = async () => { archivedProjects = [{ app_id: 1479, package_name: packageName }]; };
            window.applyCheck = async () => {
                const result = await _checkPackageDuplicate(packageName);
                if (result) _handleProjectCreateConflict(result.code, result.details);
                return result;
            };
        }, packageName);
        assert.equal(await page.evaluate(async () => {
            packageResponse = { status: 'ok' };
            return applyCheck();
        }), null, 'A stale local project must not override server availability');
        assert.deepEqual(await page.evaluate(() => lastCheck),
            ['/api/projects/check-package', { owner_id: 1, package_name: packageName, init_data: 'signed-fixture' }]);

        await page.evaluate(async packageName => {
            packageResponse = { status: 'error', code: 'ALREADY_ACTIVE', details: { existing_app_id: 1479, package_name: packageName } };
            await applyCheck();
        }, packageName);
        assert.equal(await page.locator('#package-conflict-modal.active').count(), 0);
        assert.equal(await page.locator('#package-error-action-btn').textContent(),
            await page.evaluate(() => window.t('packageConflictOpenProject', {}, lang)));
        await page.locator('#package-error-action-btn').click();
        await page.waitForSelector('#project-card-1479.highlight-pulse', { state: 'attached' });
        assert.equal(await page.evaluate(() => openedTab), 'projects');

        await page.evaluate(async packageName => {
            packageResponse = { status: 'error', code: 'NEEDS_RESTART', details: { source_app_id: 1479, package_name: packageName } };
            await applyCheck();
        }, packageName);
        await page.locator('#package-error-action-btn').click();
        await page.waitForSelector('#archive-card-1479.highlight-pulse', { state: 'attached' });
        assert.equal(await page.locator('#archive-list.is-collapsed').count(), 0);
        assert.equal(await page.evaluate(() => supportLinks.length), 0);

        await page.evaluate(async () => {
            packageResponse = { status: 'error', code: 'ALREADY_OWNED' };
            await applyCheck();
        });
        assert.equal(await page.locator('#package-conflict-modal.active').count(), 1);
        await page.locator('#package-conflict-modal button').click();
        assert.match(await page.evaluate(() => decodeURIComponent(supportLinks[0])), /example\.fixture\.project$/);
        assert.deepEqual(errors, []);
    } finally {
        await page.close();
    }
}

async function main() {
    const browser = await chromium.launch({ headless: true, channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome' });
    try {
        await verify(browser, 'en', 390);
        await verify(browser, 'ru', 360);
        console.log('Showcase ownership, stale projects, and package conflicts passed in EN and RU');
    } finally {
        await browser.close();
    }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
